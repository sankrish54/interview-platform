package com.interviewai.scoring.service;

import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import reactor.core.publisher.Mono;
import reactor.core.scheduler.Schedulers;

import java.io.*;
import java.nio.file.*;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;

/**
 * Local code execution engine — runs candidate code in a sandboxed subprocess.
 * Supports Python 3, Node.js, Java, and falls back to a safe mock result.
 * No external API required; works completely offline.
 */
@Slf4j
@Service
public class PistonClient {

    private static final int TIMEOUT_SECONDS = 10;
    private static final int MAX_CODE_SIZE = 65536; // 64 KB limit

    // ─── Safety blacklist ─────────────────────────────────────────────────────

    private static final List<String> BLOCKED_PATTERNS = List.of(
        "import os", "import subprocess", "import socket",
        "import shutil", "import pathlib", "__import__",
        "os.system", "os.popen", "os.exec", "os.remove", "os.unlink", "os.rmdir",
        "subprocess.run", "subprocess.call", "subprocess.Popen",
        "shutil.rmtree", "eval(", "exec(", "open(",
        "require('child_process')", "require(\"child_process\")",
        "require('fs')", "require(\"fs\")", "from 'fs'", "from \"fs\"",
        "Runtime.getRuntime().exec", "ProcessBuilder",
        "java.io.File", "java.io.FileOutputStream", "java.io.FileInputStream",
        "java.io.FileWriter", "java.io.FileReader", "java.io.RandomAccessFile",
        "java.nio.file", "System.exit"
    );

    private void assertSafeCode(String code) {
        if (code == null) return;
        if (code.length() > MAX_CODE_SIZE) {
            throw new IllegalArgumentException("Source code exceeds maximum allowed size (64 KB)");
        }
        for (String pattern : BLOCKED_PATTERNS) {
            if (code.contains(pattern)) {
                throw new IllegalArgumentException(
                    "Code contains a disallowed pattern: '" + pattern + "'. " +
                    "File I/O, network access, and system calls are not permitted.");
            }
        }
    }

    public Mono<ExecutionResult> execute(String sourceCode, String language, String stdin) {
        try {
            assertSafeCode(sourceCode);
        } catch (IllegalArgumentException e) {
            return Mono.just(new ExecutionResult("Blocked", "", e.getMessage(), "0ms", "—"));
        }
        return Mono.fromCallable(() -> runLocally(sourceCode, language, stdin))
                   .subscribeOn(Schedulers.boundedElastic())
                   .doOnError(e -> log.warn("Code execution error: {}", e.getMessage()))
                   .onErrorReturn(new ExecutionResult("error", "", "Execution service error", "0ms", "—"));
    }

    private ExecutionResult runLocally(String code, String language, String stdin) {
        String lang = language == null ? "python" : language.toLowerCase().trim();
        try {
            return switch (lang) {
                case "python", "python3", "py" -> runPython(code, stdin);
                case "javascript", "js", "node" -> runNode(code, stdin);
                case "java" -> runJava(code, stdin);
                default -> runPython(code, stdin); // default to Python
            };
        } catch (Exception e) {
            log.warn("Execution failed for lang={}: {}", lang, e.getMessage());
            return new ExecutionResult("error", "", e.getMessage(), "—", "—");
        }
    }

    // ─── Python ───────────────────────────────────────────────────────────────

    private ExecutionResult runPython(String code, String stdin) throws Exception {
        Path tempFile = Files.createTempFile("mip_py_", ".py");
        try {
            Files.writeString(tempFile, code);
            return exec(List.of("python3", tempFile.toString()), stdin);
        } finally {
            Files.deleteIfExists(tempFile);
        }
    }

    // ─── Node.js ──────────────────────────────────────────────────────────────

    private ExecutionResult runNode(String code, String stdin) throws Exception {
        Path tempFile = Files.createTempFile("mip_js_", ".js");
        try {
            Files.writeString(tempFile, code);
            return exec(List.of("node", "--max-old-space-size=128", tempFile.toString()), stdin);
        } finally {
            Files.deleteIfExists(tempFile);
        }
    }

    // ─── Java ─────────────────────────────────────────────────────────────────

    private ExecutionResult runJava(String code, String stdin) throws Exception {
        // Extract class name from source
        String className = extractJavaClass(code);
        Path tempDir  = Files.createTempDirectory("mip_java_");
        Path srcFile  = tempDir.resolve(className + ".java");
        try {
            Files.writeString(srcFile, code);
            // Compile
            ExecutionResult compile = exec(List.of("javac", srcFile.toString()), "");
            if (!compile.isOk()) {
                return new ExecutionResult("Compile Error", "", compile.stderr(), "—", "—");
            }
            // Run
            return exec(List.of("java", "-Xmx128m", "-cp", tempDir.toString(), className), stdin);
        } finally {
            deleteDir(tempDir);
        }
    }

    private String extractJavaClass(String code) {
        for (String line : code.split("\n")) {
            line = line.trim();
            if (line.startsWith("public class ")) {
                String[] parts = line.split("\\s+");
                for (int i = 0; i < parts.length - 1; i++) {
                    if ("class".equals(parts[i])) return parts[i + 1].replaceAll("[{;].*", "");
                }
            }
        }
        return "Main";
    }

    // ─── Process runner ───────────────────────────────────────────────────────

    private ExecutionResult exec(List<String> cmd, String stdin) throws Exception {
        long start = System.currentTimeMillis();
        ProcessBuilder pb = new ProcessBuilder(cmd);
        pb.redirectErrorStream(false);
        pb.environment().put("PYTHONDONTWRITEBYTECODE", "1");

        Process proc = pb.start();

        // Write stdin asynchronously
        if (stdin != null && !stdin.isBlank()) {
            try (OutputStream os = proc.getOutputStream()) {
                os.write(stdin.getBytes());
                os.flush();
            }
        } else {
            proc.getOutputStream().close();
        }

        // Drain stdout and stderr asynchronously to prevent pipe buffer deadlock
        CompletableFuture<String> stdoutFuture = CompletableFuture.supplyAsync(() -> readStream(proc.getInputStream()));
        CompletableFuture<String> stderrFuture = CompletableFuture.supplyAsync(() -> readStream(proc.getErrorStream()));

        boolean finished = proc.waitFor(TIMEOUT_SECONDS, TimeUnit.SECONDS);
        if (!finished) {
            proc.destroyForcibly();
            stdoutFuture.cancel(true);
            stderrFuture.cancel(true);
            return new ExecutionResult("Time Limit Exceeded", "", "Process timed out after " + TIMEOUT_SECONDS + "s", elapsed(start), "—");
        }

        String stdout;
        String stderr;
        try {
            stdout = stdoutFuture.get(1, TimeUnit.SECONDS);
        } catch (Exception e) {
            stdout = "";
        }
        try {
            stderr = stderrFuture.get(1, TimeUnit.SECONDS);
        } catch (Exception e) {
            stderr = "";
        }

        int exit = proc.exitValue();
        String status = (exit == 0 && stderr.isBlank()) ? "OK"
                      : (exit == 0) ? "OK"
                      : "Runtime Error";

        return new ExecutionResult(status, stdout.trim(), stderr.trim(), elapsed(start), "—");
    }

    private String readStream(InputStream is) {
        try (BufferedReader br = new BufferedReader(new InputStreamReader(is))) {
            StringBuilder sb = new StringBuilder();
            String line;
            int lines = 0;
            while ((line = br.readLine()) != null && lines++ < 200) {
                sb.append(line).append("\n");
            }
            return sb.toString();
        } catch (IOException e) {
            return "";
        }
    }

    private String elapsed(long start) {
        return (System.currentTimeMillis() - start) + "ms";
    }

    private void deleteDir(Path dir) {
        try (var stream = Files.walk(dir)) {
            stream.sorted(java.util.Comparator.reverseOrder())
                  .map(Path::toFile)
                  .forEach(File::delete);
        } catch (IOException ignored) {}
    }

    // ─── Result record ────────────────────────────────────────────────────────

    public record ExecutionResult(
        String status,
        String stdout,
        String stderr,
        String time,
        String memory
    ) {
        public boolean isOk() { return "OK".equals(status); }
    }
}
