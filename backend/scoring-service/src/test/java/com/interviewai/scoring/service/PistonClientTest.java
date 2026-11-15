package com.interviewai.scoring.service;

import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class PistonClientTest {
    private final PistonClient client = new PistonClient();
    @Test void executesSafePython() { var result = client.execute("print('hello')", "python", "").block(); assertNotNull(result); assertEquals("OK", result.status()); assertEquals("hello", result.stdout()); }
    @Test void blocksDisallowedCodeWithoutRunningIt() { var result = client.execute("import os\nprint('bad')", "python", "").block(); assertEquals("Blocked", result.status()); assertTrue(result.stderr().contains("import os")); assertFalse(result.isOk()); }
    @Test void blocksFileIo() { var result = client.execute("open('/etc/passwd')", "python", "").block(); assertEquals("Blocked", result.status()); assertTrue(result.stderr().contains("open(")); assertFalse(result.isOk()); }
    @Test void blocksOversizedCode() { String huge = "a = 1\n".repeat(20000); var result = client.execute(huge, "python", "").block(); assertEquals("Blocked", result.status()); assertTrue(result.stderr().contains("exceeds maximum allowed size")); assertFalse(result.isOk()); }
    @Test void defaultsUnknownLanguageToPython() { var result = client.execute("print(2 + 2)", "unknown", "").block(); assertEquals("4", result.stdout()); }
}
