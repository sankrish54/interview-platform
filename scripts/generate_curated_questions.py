import json
import re

# Comprehensive question bank curated from the 26 PDF documents
# with deep research for AI scoring and evaluation.

QUESTIONS = {
    'SPRING': [
        {
            'id': 'ts11', 'questionType': 'THEORY', 'difficulty': 'MEDIUM', 'category': 'JAVA_BACKEND',
            'title': 'Spring Bean Scopes and Prototype Injection into Singleton',
            'tags': ['spring', 'bean-scopes', 'prototype', 'singleton', 'lookup'],
            'hints': ['singleton vs prototype, object-provider, @Lookup, scoped proxy'],
            'description': 'Can you explain the standard Spring bean scopes (Singleton, Prototype, Request, Session)? What problem occurs when a Prototype bean is injected into a Singleton bean, and what are the three idiomatic ways in Spring to solve it?',
            'answer': 'Spring scopes: Singleton (one instance per ApplicationContext, default), Prototype (new instance every time requested), Request (one per HTTP request), Session (one per HTTP session), Application (one per ServletContext). Prototype-in-Singleton problem: Since Singleton is instantiated once at startup, any Prototype bean injected via @Autowired is only injected once, effectively behaving like a Singleton. Solutions: 1) Method Injection using @Lookup: Spring CGLIB dynamically overrides the method to fetch a new prototype instance from ApplicationContext on each call. 2) ObjectProvider<T> or Provider<T>: Inject ObjectProvider<MyPrototype> and call provider.getObject() whenever a new instance is needed. 3) Scoped Proxy: Mark the prototype with @Scope(value = "prototype", proxyMode = ScopedProxyMode.TARGET_CLASS), injecting a proxy that delegates calls to a fresh instance.'
        },
        {
            'id': 'ts12', 'questionType': 'THEORY', 'difficulty': 'HARD', 'category': 'JAVA_BACKEND',
            'title': 'Spring Bean Lifecycle and Extension Points',
            'tags': ['spring', 'bean-lifecycle', 'bpp', 'post-construct'],
            'hints': ['Instantiation, populate properties, Aware interfaces, BeanPostProcessor, @PostConstruct, InitializingBean, DisposableBean'],
            'description': 'Walk me through the complete lifecycle of a Spring Bean from instantiation to destruction. Where do BeanPostProcessors, Aware interfaces, @PostConstruct, and InitializingBean fit in this sequence?',
            'answer': 'Complete Spring Bean Lifecycle: 1) Bean definition loading and BeanFactoryPostProcessor execution. 2) Instantiation: Constructor reflection creates the raw instance. 3) Populate properties: Dependencies injected via reflection. 4) Aware interfaces: setBeanName(), setBeanFactory(), setApplicationContext() invoked. 5) BeanPostProcessor.postProcessBeforeInitialization(): Executed before any custom init methods; processes @PostConstruct. 6) Initialization callbacks: InitializingBean.afterPropertiesSet(), then custom init-method defined in @Bean(initMethod="..."). 7) BeanPostProcessor.postProcessAfterInitialization(): Wraps bean in dynamic proxies (AOP, @Transactional, @Async). 8) Bean is ready for use. 9) Destruction: Container shutdown triggers @PreDestroy, then DisposableBean.destroy(), then custom destroy-method.'
        },
        {
            'id': 'ts13', 'questionType': 'THEORY', 'difficulty': 'EASY', 'category': 'JAVA_BACKEND',
            'title': 'BeanFactory vs ApplicationContext in Spring',
            'tags': ['spring', 'beanfactory', 'applicationcontext', 'ioc'],
            'hints': ['lazy loading vs eager pre-instantiation, enterprise features, i18n, event publication'],
            'description': 'What are the architectural differences between BeanFactory and ApplicationContext in the Spring Framework? When would you use one over the other?',
            'answer': 'BeanFactory is the basic IoC container (org.springframework.beans.factory.BeanFactory). It provides basic DI and lazily instantiates singletons only when getBean() is called, keeping memory footprint low (useful for constrained environments). ApplicationContext (org.springframework.context.ApplicationContext) is a sub-interface extending BeanFactory with enterprise capabilities: 1) Eager pre-instantiation of singletons at startup, detecting configuration errors early. 2) Built-in MessageSource for internationalization (i18n). 3) ApplicationEventPublisher for loosely-coupled event publication and listening (@EventListener). 4) Integrated resource loading (ResourceLoader). 5) Automatic registration of BeanPostProcessors and BeanFactoryPostProcessors. In production Spring applications and Spring Boot, ApplicationContext is always preferred.'
        },
        {
            'id': 'ts14', 'questionType': 'THEORY', 'difficulty': 'HARD', 'category': 'JAVA_BACKEND',
            'title': 'Spring Circular Dependency and Three-Level Cache',
            'tags': ['spring', 'circular-dependency', 'three-level-cache', 'singleton'],
            'hints': ['singletonObjects, earlySingletonObjects, singletonFactories, constructor vs setter'],
            'description': 'How does Spring resolve circular dependencies between beans when using setter or field injection? Explain the role of the 3-level cache (singletonObjects, earlySingletonObjects, singletonFactories), and why constructor circular injection fails.',
            'answer': 'Spring uses a 3-level cache in DefaultSingletonBeanRegistry to resolve circular references for setter/field injection: Level 1 (singletonObjects): Fully initialized beans ready for production. Level 2 (earlySingletonObjects): Early raw bean instances created before initialization (resolves circular refs without re-invoking ObjectFactory). Level 3 (singletonFactories): ObjectFactories holding early lambdas that can generate early proxy references if AOP applies. Flow (Bean A depends on B, B depends on A): A is created, early reference registered in Level 3. While injecting properties, Spring sees B is needed, creates B. B needs A, checks Level 1 (miss), Level 2 (miss), Level 3 (hit: retrieves A from factory, moves A to Level 2 earlySingletonObjects). B completes and is added to Level 1. Control returns to A, which completes and moves to Level 1. Why constructor injection fails: Neither bean can be instantiated first; Spring cannot instantiate A without calling constructor which requires B, causing BeanCurrentlyInCreationException. In Spring Boot 2.6+, circular dependencies are disabled by default (spring.main.allow-circular-references=false).'
        },
        {
            'id': 'ts15', 'questionType': 'THEORY', 'difficulty': 'HARD', 'category': 'JAVA_BACKEND',
            'title': 'Spring AOP Proxy Mechanisms and Self-Invocation Issue',
            'tags': ['spring', 'aop', 'proxy', 'cglib', 'self-invocation'],
            'hints': ['JDK dynamic proxy vs CGLIB, self-invocation bypass, AopContext.currentProxy()'],
            'description': 'How does Spring AOP implement proxies using JDK Dynamic Proxies versus CGLIB? Why does calling a @Transactional method from another method inside the same class fail to execute the transaction, and how can it be resolved?',
            'answer': 'Spring AOP uses dynamic proxies: 1) JDK Dynamic Proxy: Used when the target class implements an interface. Proxies are generated at runtime using java.lang.reflect.Proxy, delegating to an InvocationHandler. 2) CGLIB (Code Generation Library): Used for concrete classes without interfaces (and default in Spring Boot 2+). Generates dynamic bytecode subclasses at runtime, intercepting methods via MethodInterceptor. Self-Invocation Problem: Spring AOP advice (@Transactional, @Async, @Cacheable) executes because callers invoke the proxy, which wraps the call with interception logic before delegating to the target object. When methodA() calls methodB() within the same class (this.methodB()), the call bypasses the proxy and executes directly on the raw instance, so the transaction interceptor is never invoked. Solutions: 1) Extract methodB() into a separate bean. 2) Self-inject the bean using @Autowired private MyService self; and call self.methodB(). 3) Use AopContext.currentProxy() with exposeProxy=true. 4) Use AspectJ compile-time or load-time weaving instead of Spring AOP proxies.'
        },
        {
            'id': 'ts16', 'questionType': 'THEORY', 'difficulty': 'MEDIUM', 'category': 'JAVA_BACKEND',
            'title': 'Spring @Transactional Propagation Behaviors',
            'tags': ['spring', 'transactions', 'propagation', 'rollback'],
            'hints': ['REQUIRED, REQUIRES_NEW, NESTED, SUPPORTS, MANDATORY, NOT_SUPPORTED, NEVER'],
            'description': 'Can you explain the key @Transactional propagation types in Spring? Specifically contrast REQUIRED, REQUIRES_NEW, and NESTED with real-world financial or audit logging scenarios.',
            'answer': 'Propagation defines transaction boundary behavior when a transactional method is called by another: 1) REQUIRED (default): Joins existing transaction if one exists; creates a new one if none. If outer or inner fails, entire transaction rolls back. 2) REQUIRES_NEW: Suspends the existing outer transaction and always starts an independent, new transaction. Inner transaction commits or rolls back independently of outer. Real-world use: Audit logging or notifications that must persist even if the main financial transfer rolls back. 3) NESTED: Executes within a nested transaction using JDBC savepoints if an active transaction exists. If the nested transaction fails, it rolls back to the savepoint without affecting the outer transaction; however, if the outer transaction rolls back, nested work also rolls back. Real-world use: Optional sub-steps like applying bonus points. 4) SUPPORTS: Runs in transaction if caller has one, otherwise runs non-transactionally. 5) MANDATORY: Requires an existing transaction; throws TransactionRequiredException if none. 6) NOT_SUPPORTED: Suspends active transaction and runs non-transactionally. 7) NEVER: Throws exception if active transaction exists.'
        },
        {
            'id': 'ts17', 'questionType': 'THEORY', 'difficulty': 'MEDIUM', 'category': 'JAVA_BACKEND',
            'title': 'Spring @Transactional Rollback Rules on Exceptions',
            'tags': ['spring', 'transactions', 'rollback', 'exceptions'],
            'hints': ['RuntimeException vs Checked Exception, rollbackFor, noRollbackFor'],
            'description': 'What is Spring default rollback rule when an exception is thrown in a @Transactional method? What happens if a checked Exception (e.g., IOException or SQLException) is thrown, and how do you ensure rollback occurs?',
            'answer': 'Default Rollback Behavior: By default, Spring @Transactional only marks the transaction for rollback on unchecked exceptions (subclasses of RuntimeException) and Errors. If a checked exception (inheriting from java.lang.Exception) is thrown, Spring commits the transaction despite the exception. Why: Spring follows the EJB convention that checked exceptions represent expected business recovery conditions, not unexpected system failures. How to fix: Explicitly specify rollbackFor = Exception.class or the specific checked exceptions on the annotation: @Transactional(rollbackFor = {Exception.class, CustomBusinessException.class}). Conversely, noRollbackFor = SpecificException.class can prevent rollback for benign errors.'
        },
        {
            'id': 'ts18', 'questionType': 'THEORY', 'difficulty': 'HARD', 'category': 'JAVA_BACKEND',
            'title': 'Transaction Isolation Levels and Database Concurrency Anomalies',
            'tags': ['spring', 'database', 'isolation-levels', 'acid', 'concurrency'],
            'hints': ['READ_UNCOMMITTED, READ_COMMITTED, REPEATABLE_READ, SERIALIZABLE, dirty read, non-repeatable read, phantom read'],
            'description': 'What are the four SQL standard transaction isolation levels? Explain the three concurrency phenomena (Dirty Read, Non-Repeatable Read, Phantom Read) each prevents, and how you configure isolation in Spring.',
            'answer': 'Isolation levels in Spring (@Transactional(isolation = Isolation.XYZ)): 1) READ_UNCOMMITTED: Allows Dirty Reads (reading uncommitted changes from concurrent transactions that may later roll back). Lowest isolation, highest throughput. 2) READ_COMMITTED (default in PostgreSQL, Oracle, SQL Server): Prevents Dirty Reads. Suffers from Non-Repeatable Reads: reading the same row twice within a transaction returns different values because another transaction committed an update in between. 3) REPEATABLE_READ (default in MySQL InnoDB): Prevents Dirty and Non-Repeatable Reads via Multi-Version Concurrency Control (MVCC) snapshot reads. Can theoretically suffer from Phantom Reads: executing a range query (e.g. count WHERE age > 30) returns newly inserted rows committed by another transaction (InnoDB prevents this via Next-Key Locking). 4) SERIALIZABLE: Strictest isolation; executes transactions as if strictly sequential. Eliminates all anomalies using predicate/range locks, but causes high lock contention and risk of serialization failures/deadlocks.'
        },
        {
            'id': 'ts19', 'questionType': 'THEORY', 'difficulty': 'EASY', 'category': 'JAVA_BACKEND',
            'title': '@SpringBootApplication Internals and Component Scanning',
            'tags': ['spring-boot', 'annotations', 'componentscan', 'configuration'],
            'hints': ['@Configuration, @EnableAutoConfiguration, @ComponentScan, package scanning'],
            'description': 'What annotations compose @SpringBootApplication? How does component scanning work, and why does placing classes outside the main application package cause NoSuchBeanDefinitionException?',
            'answer': '@SpringBootApplication is a meta-annotation combining three primary annotations: 1) @SpringBootConfiguration (specialized @Configuration): Identifies the class as a source of bean definitions and allows context configuration. 2) @EnableAutoConfiguration: Enables Spring Boot auto-configuration mechanism by reading META-INF/spring/org.springframework.boot.autoconfigure.AutoConfiguration.imports. 3) @ComponentScan: Tells Spring to scan the package of the annotated class and all its subpackages for @Component, @Service, @Repository, and @Controller beans. Package Scanning Caveat: Because @ComponentScan default base package is the package where the main class resides, placing beans in an outside package (e.g. com.other.service while main is com.app.MainApplication) means Spring will not discover them, leading to NoSuchBeanDefinitionException. Solutions: Move beans into a subpackage of main, or explicitly declare @ComponentScan(basePackages = {"com.app", "com.other"}).'
        },
        {
            'id': 'ts20', 'questionType': 'THEORY', 'difficulty': 'MEDIUM', 'category': 'JAVA_BACKEND',
            'title': '@ConfigurationProperties vs @Value in Spring Boot',
            'tags': ['spring-boot', 'configuration', 'properties', 'validation'],
            'hints': ['type safety, relaxed binding, validation, immutability with records'],
            'description': 'Compare @ConfigurationProperties and @Value in Spring Boot. Why is @ConfigurationProperties preferred in enterprise applications, and how does it support type-safe binding and validation?',
            'answer': '@Value: Injects individual property values using SpEL/expressions (@Value("${app.timeout:5000}")). Drawbacks: No relaxed binding, no hierarchical grouping, no type safety (runtime casting errors), no validation, scattered property keys across classes. @ConfigurationProperties: Binds a hierarchical group of properties to a structured POJO or Java Record (@ConfigurationProperties(prefix = "app.mail")). Advantages: 1) Type-safety: Strongly typed fields (Duration, DataSize, nested objects, lists). 2) Relaxed binding: app.mail.max-threads, app.mail.maxThreads, and APP_MAIL_MAX_THREADS all bind seamlessly. 3) Validation: Supports JSR-380 (@Validated, @NotNull, @Min) to fail-fast on startup if configuration is invalid. 4) Immutability: Works with Java Records with constructor binding (@ConfigurationPropertiesScan).'
        },
        {
            'id': 'ts21', 'questionType': 'THEORY', 'difficulty': 'HARD', 'category': 'JAVA_BACKEND',
            'title': 'Designing and Implementing a Custom Spring Boot Starter',
            'tags': ['spring-boot', 'starter', 'autoconfiguration', 'conditional'],
            'hints': ['pom.xml, autoconfigure, spring.factories vs AutoConfiguration.imports, @ConditionalOnMissingBean'],
            'description': 'What components make up a custom Spring Boot Starter? Walk through creating one, including AutoConfiguration class, @Conditional annotations, and registering it in modern Spring Boot 3.',
            'answer': 'A custom starter typically consists of two modules: 1) my-starter: An empty pom that pulls in dependencies and the auto-configure module for consumer convenience. 2) my-starter-autoconfigure: Contains the actual configuration code. Key steps: 1) Define Properties: A POJO marked with @ConfigurationProperties(prefix = "custom.feature") with getters/setters. 2) AutoConfiguration Class: Marked with @AutoConfiguration, @EnableConfigurationProperties(CustomProperties.class), and conditional annotations: @ConditionalOnClass(TargetService.class), @ConditionalOnProperty(prefix = "custom.feature", name = "enabled", havingValue = "true", matchIfMissing = true). 3) Define Beans: Methods annotated with @Bean and @ConditionalOnMissingBean, allowing consuming apps to override the default bean. 4) Modern Registration in Spring Boot 3: Place the fully qualified class name in META-INF/spring/org.springframework.boot.autoconfigure.AutoConfiguration.imports (in Spring Boot 1 & 2 it was META-INF/spring.factories under EnableAutoConfiguration key).'
        },
        {
            'id': 'ts22', 'questionType': 'THEORY', 'difficulty': 'MEDIUM', 'category': 'JAVA_BACKEND',
            'title': 'Spring Boot Actuator: Custom Endpoints and Prometheus Scraping',
            'tags': ['spring-boot', 'actuator', 'prometheus', 'metrics', 'micrometer'],
            'hints': ['@Endpoint, @ReadOperation, @WriteOperation, Micrometer, management.endpoints'],
            'description': 'How does Spring Boot Actuator expose production-ready metrics? How do you create a custom Actuator endpoint and integrate Prometheus with Micrometer for monitoring?',
            'answer': 'Spring Boot Actuator provides operational endpoints (health, info, metrics, env, loggers) for monitoring running services. Custom Endpoint: Annotate class with @Component and @Endpoint(id = "releaseInfo"). Use @ReadOperation for GET requests (read data), @WriteOperation for POST requests (mutate state/toggle feature), and @DeleteOperation for DELETE. Prometheus Integration: Add micrometer-registry-prometheus dependency. Spring Boot automatically configures PrometheusMeterRegistry. Expose endpoint via management.endpoints.web.exposure.include=health,info,prometheus. Prometheus scrapes /actuator/prometheus at regular intervals (pull model) formatted in Prometheus text exposition format. Application code records custom metrics via Micrometer MeterRegistry (Counter.increment(), Timer.record(), Gauge.builder()).'
        },
        {
            'id': 'ts23', 'questionType': 'THEORY', 'difficulty': 'MEDIUM', 'category': 'JAVA_BACKEND',
            'title': 'Spring Boot Graceful Shutdown Mechanics',
            'tags': ['spring-boot', 'shutdown', 'graceful', 'kubernetes'],
            'hints': ['server.shutdown=graceful, timeout, active request draining, SIGTERM'],
            'description': 'How does graceful shutdown work in Spring Boot? Why is it critical in containerized environments like Kubernetes, and how do you configure it?',
            'answer': 'Graceful shutdown allows the embedded web server (Tomcat/Jetty/Undertow) to stop accepting new HTTP requests while allowing in-flight requests to complete within a configured grace period before the JVM terminates. Why critical in Kubernetes: When a pod is terminated (scale-down, rolling update), Kubernetes sends SIGTERM. Without graceful shutdown, the container exits immediately, aborting active user transactions, breaking HTTP connections, and throwing 502/503 errors to clients. Configuration: 1) server.shutdown=graceful (enables graceful shutdown on web server). 2) spring.lifecycle.timeout-per-shutdown-phase=30s (maximum time allowed for active requests to finish before forceful abort). Kubernetes coordination: Combine with a preStop sleep hook (e.g. sleep 5) to allow ingress controllers and kube-proxy time to remove the terminating pod IP from endpoints before the app stops listening.'
        },
        {
            'id': 'ts24', 'questionType': 'THEORY', 'difficulty': 'HARD', 'category': 'JAVA_BACKEND',
            'title': 'Virtual Threads (Project Loom) in Spring Boot 3.2+',
            'tags': ['spring-boot', 'virtual-threads', 'loom', 'concurrency'],
            'hints': ['spring.threads.virtual.enabled=true, carrier threads, thread pinning, synchronized vs ReentrantLock'],
            'description': 'How do Virtual Threads (Project Loom) work in Spring Boot 3.2+? What are the throughput benefits for I/O-bound microservices, and what is the thread pinning caveat with synchronized blocks?',
            'answer': 'Virtual Threads (Java 21+) are lightweight user-mode threads managed by the JVM rather than OS kernel threads. In Spring Boot 3.2+, enabling spring.threads.virtual.enabled=true configures Tomcat and @Async executors to dispatch each incoming request on a new virtual thread instead of pooling platform threads. Throughput Advantage: Traditional thread-per-request models are constrained to ~200-500 platform threads due to OS memory (1MB stack per thread). When threads block on database/HTTP calls, they idle. Virtual threads unmount from their underlying OS "carrier thread" upon blocking and remount when I/O completes. Millions of virtual threads can run concurrently with near-zero memory overhead. Thread Pinning Caveat: A virtual thread is "pinned" to its carrier thread when blocking inside a synchronized block or native method (JNI). When pinned, the carrier thread cannot be released, degrading concurrency. Fix: Replace synchronized blocks guarding I/O operations with java.util.concurrent.locks.ReentrantLock.'
        },
        {
            'id': 'ts25', 'questionType': 'THEORY', 'difficulty': 'HARD', 'category': 'JAVA_BACKEND',
            'title': 'GraalVM Native Image and Ahead-of-Time (AOT) in Spring Boot 3',
            'tags': ['spring-boot', 'graalvm', 'aot', 'native-image'],
            'hints': ['Ahead-of-Time compilation, instant startup, low memory, reflection configuration, closed-world assumption'],
            'description': 'What is GraalVM Native Image compilation in Spring Boot 3? What are the benefits for serverless and cloud deployments, and what are the trade-offs and limitations compared to JVM execution?',
            'answer': 'Spring Boot 3 AOT engine processes the application at build time: evaluates @Conditional annotations, pre-generates bean definitions, and produces reachability metadata. GraalVM native-image compiler then compiles Java bytecode directly into a standalone platform-specific binary using the Closed-World Assumption. Benefits: 1) Instant Startup: Starts in 10-50 milliseconds (vs 2-5 seconds on JVM), ideal for AWS Lambda / GCP Cloud Run and rapid scaling. 2) Minimal Memory Footprint: Consumes ~30-50MB RAM (vs 300-500MB on JVM) by eliminating JVM class metadata and JIT compiler runtime overhead. Trade-offs & Limitations: 1) Closed-World Assumption requires explicit reachability metadata (reflection-config.json) for reflection, dynamic proxies, serialization, and resource loading. 2) Long build times: Compiling native images requires significant CPU and memory (several minutes). 3) Peak throughput: JIT-compiled HotSpot JVM can outperform native image in long-running steady-state applications due to runtime profile-guided optimization.'
        },
        {
            'id': 'ts26', 'questionType': 'THEORY', 'difficulty': 'MEDIUM', 'category': 'JAVA_BACKEND',
            'title': 'HikariCP Connection Pool Tuning and Leak Detection',
            'tags': ['spring-boot', 'hikaricp', 'database', 'connection-pool'],
            'hints': ['maximumPoolSize, minimumIdle, connectionTimeout, leakDetectionThreshold'],
            'description': 'How does HikariCP manage database connections in Spring Boot? How do you calculate optimal maximumPoolSize, and how do you detect and prevent connection leaks in production?',
            'answer': 'HikariCP is the default, high-performance JDBC connection pool in Spring Boot. Key Configuration Parameters: 1) maximumPoolSize: Total connections (active + idle). Sizing formula (PostgreSQL/Oracle recommendation): pool_size = (core_count * 2) + effective_spindle_count. A modest pool size (10-30) often yields higher throughput than 200+ by eliminating disk I/O thrashing and database context switching. 2) connectionTimeout: Milliseconds to wait for a connection from pool before throwing SQLException (default 30s; recommend 3-5s in high-traffic APIs to fail fast). 3) minimumIdle: Recommend keeping equal to maximumPoolSize (fixed pool) for consistent performance. 4) idleTimeout & maxLifetime: maxLifetime should be 30-60 seconds shorter than database server wait_timeout to prevent using severed connections. Leak Detection: Set spring.datasource.hikari.leak-detection-threshold=5000 (ms). If a thread holds a connection longer than 5 seconds without returning it to the pool, HikariCP logs an Apparent connection leak exception with full stack trace showing where the connection was checked out.'
        },
        {
            'id': 'ts27', 'questionType': 'THEORY', 'difficulty': 'MEDIUM', 'category': 'JAVA_BACKEND',
            'title': 'Modern Spring Security 6 SecurityFilterChain Architecture',
            'tags': ['spring-security', 'filterchain', 'authentication', 'security'],
            'hints': ['SecurityFilterChain bean, HttpSecurity, AuthenticationManager, UserDetailsService'],
            'description': 'How has Spring Security evolved in version 6? Explain the component-based configuration with SecurityFilterChain bean instead of WebSecurityConfigurerAdapter, and how request matching and authorization are defined.',
            'answer': 'Spring Security 6 (Spring Boot 3) completely removed WebSecurityConfigurerAdapter in favor of a component-based model exposing a SecurityFilterChain @Bean. Architecture: 1) SecurityFilterChain Bean: Defined with @Bean public SecurityFilterChain filterChain(HttpSecurity http) throws Exception. Configured via lambda DSL (http.authorizeHttpRequests(auth -> auth.requestMatchers("/public/**").permitAll().anyRequest().authenticated())). 2) AuthenticationManager: Exposed via AuthenticationConfiguration.getAuthenticationManager(). 3) UserDetailsService & PasswordEncoder: Expose DaoAuthenticationProvider or configure UserDetailsService bean with BCryptPasswordEncoder. 4) Stateless Session Policy: http.sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS)) for token-based APIs. 5) Custom Filters: Added via http.addFilterBefore(jwtAuthFilter, UsernamePasswordAuthenticationFilter.class). The lambda DSL enforces explicit, immutable configuration without method chaining side-effects.'
        },
        {
            'id': 'ts28', 'questionType': 'THEORY', 'difficulty': 'MEDIUM', 'category': 'JAVA_BACKEND',
            'title': 'CSRF (Cross-Site Request Forgery) in REST vs Session Applications',
            'tags': ['spring-security', 'csrf', 'security', 'cors'],
            'hints': ['CSRF token, SameSite cookie, stateless REST, Bearer token'],
            'description': 'What is Cross-Site Request Forgery (CSRF)? Why do stateless REST APIs using Authorization: Bearer JWT headers typically disable CSRF, while cookie-based authentication requires it?',
            'answer': 'CSRF Attack: An attacker tricks an authenticated browser into submitting unauthorized requests to a target website where the victim is logged in. Because browsers automatically attach ambient credentials (cookies, HTTP basic auth) to cross-origin requests, the target server cannot differentiate legitimate user requests from attacker-triggered requests. Why Cookie-Auth Requires CSRF: If a session ID or JWT is stored in an HTTP cookie, any third-party malicious website can forge a POST request to your API and the browser will attach the cookie automatically. CSRF protection requires a cryptographically random token (synchronizer token) stored on the client and sent in a custom header (X-XSRF-TOKEN); cross-origin sites cannot read this token due to the Same-Origin Policy. Why Stateless Bearer REST APIs Disable CSRF: Mobile apps and SPAs that store tokens in memory/localStorage send the token via Authorization: Bearer <JWT> header. Browsers never automatically attach custom headers to cross-origin requests. Since no ambient credentials are used, CSRF attacks are impossible and http.csrf(csrf -> csrf.disable()) is safe.'
        },
        {
            'id': 'ts29', 'questionType': 'THEORY', 'difficulty': 'MEDIUM', 'category': 'JAVA_BACKEND',
            'title': 'CORS Configuration and Filter Ordering in Spring Boot',
            'tags': ['spring-boot', 'cors', 'spring-security', 'web'],
            'hints': ['Preflight OPTIONS, Access-Control-Allow-Origin, CorsConfigurationSource, filter order'],
            'description': 'How does Cross-Origin Resource Sharing (CORS) work? Why does a preflight OPTIONS request often fail with 401/403 when Spring Security is enabled, and how do you configure CORS properly?',
            'answer': 'CORS Mechanism: Browsers enforce Same-Origin Policy (SOP). When a frontend at http://localhost:4200 calls an API at https://api.example.com, the browser sends a preflight OPTIONS request with Origin, Access-Control-Request-Method, and Access-Control-Request-Headers. The server must respond with matching Access-Control-Allow-Origin, Access-Control-Allow-Methods, and Access-Control-Allow-Headers headers. Why Preflight Fails with 401/403: Preflight OPTIONS requests sent by the browser do NOT contain credentials or Authorization headers. If Spring Security filter chain runs before the CORS filter and requires authentication on all endpoints, it rejects the preflight request with 401/403, causing the browser to abort the actual request. Proper Solution: 1) Define a CorsConfigurationSource @Bean registering allowed origins, methods, headers, and credentials. 2) Enable it in Spring Security: http.cors(cors -> cors.configurationSource(corsConfigurationSource())). This places Spring CorsFilter ahead of Spring Security authentication filters, ensuring OPTIONS requests receive valid CORS headers without authentication.'
        },
        {
            'id': 'ts30', 'questionType': 'THEORY', 'difficulty': 'HARD', 'category': 'JAVA_BACKEND',
            'title': 'OAuth 2.0 Authorization Code Flow with PKCE',
            'tags': ['spring-security', 'oauth2', 'pkce', 'oidc'],
            'hints': ['code_verifier, code_challenge, public client, authorization code interception'],
            'description': 'Explain the OAuth 2.0 Authorization Code Flow with PKCE (Proof Key for Code Exchange). Why was PKCE created for Single Page Applications (SPAs) and mobile apps, and how does it prevent code interception attacks?',
            'answer': 'Problem with Standard Auth Code in Public Clients: SPAs (Angular/React) and mobile apps cannot safely store a client_secret because frontend code is publicly inspectable. In standard flow, an attacker could intercept the authorization code from the redirect URL and exchange it for access tokens at the token endpoint without a secret. PKCE Solution (RFC 7636): 1) Client Generates Verifier: The client generates a cryptographically random code_verifier (43-128 chars) and hashes it with SHA-256 to create the code_challenge. 2) Authorization Request: Client redirects user to Authorization Server passing code_challenge and code_challenge_method=S256 (storing code_verifier securely in memory). 3) User Authenticates & Consents: Auth Server records the code_challenge and redirects back with an authorization_code. 4) Token Exchange: Client makes a POST request to /oauth2/token sending the authorization_code AND the plain code_verifier. 5) Verification: Auth Server computes SHA-256(code_verifier) and compares it with the saved code_challenge. If they match, it issues access & ID tokens. Even if an attacker intercepts the authorization code, they cannot redeem it without the original code_verifier.'
        },
        {
            'id': 'ts31', 'questionType': 'THEORY', 'difficulty': 'MEDIUM', 'category': 'JAVA_BACKEND',
            'title': 'Spring Method-Level Security with @PreAuthorize and SpEL',
            'tags': ['spring-security', 'method-security', 'preauthorize', 'spel'],
            'hints': ['@EnableMethodSecurity, @PreAuthorize, @PostAuthorize, SpEL, @PreFilter'],
            'description': 'How does Spring method security work using @PreAuthorize? Explain how Spring Expression Language (SpEL) allows fine-grained role, permission, and parameter-based authorization checks.',
            'answer': 'Method security restricts execution of specific service or repository methods based on the authenticated user principal. Enablement: Annotate a configuration class with @EnableMethodSecurity(prePostEnabled = true) in Spring Security 6. Key Annotations: 1) @PreAuthorize: Evaluates SpEL before method execution. If expression evaluates to false, throws AccessDeniedException (403). Examples: @PreAuthorize("hasRole(\'ADMIN\')"), @PreAuthorize("hasAuthority(\'USER_READ\')"), @PreAuthorize("#userId == authentication.principal.id") (verifies user can only access their own data). 2) @PostAuthorize: Evaluates expression after method executes; has access to returnObject. Useful for resource ownership checks: @PostAuthorize("returnObject.owner == authentication.name"). 3) @PreFilter & @PostFilter: Filters collections before method invocation or after return based on predicates. SpEL Evaluation: Managed by MethodSecurityExpressionHandler and SecurityEvaluationContextExtension, integrating with Spring SecurityContextHolder.'
        },
        {
            'id': 'ts32', 'questionType': 'THEORY', 'difficulty': 'MEDIUM', 'category': 'JAVA_BACKEND',
            'title': 'Spring MVC DispatcherServlet Request Processing Lifecycle',
            'tags': ['spring-mvc', 'dispatcherservlet', 'handlermapping', 'rest'],
            'hints': ['Front Controller, HandlerMapping, HandlerAdapter, HttpMessageConverter, ViewResolver'],
            'description': 'Walk through the complete request processing lifecycle of Spring MVC DispatcherServlet. How do HandlerMapping, HandlerAdapter, and HttpMessageConverter collaborate to handle a REST request?',
            'answer': 'DispatcherServlet implements the Front Controller pattern, routing all incoming HTTP requests: 1) Request Arrival: DispatcherServlet receives the HTTP request from Servlet container. 2) HandlerMapping: Queries HandlerMapping implementations (e.g. RequestMappingHandlerMapping) to locate the appropriate HandlerMethod based on URL path, HTTP method, and headers. 3) HandlerExecutionChain: Returns the HandlerMethod along with registered HandlerInterceptors. 4) Pre-handle Interceptors: Executes HandlerInterceptor.preHandle() in order. If any returns false, request stops. 5) HandlerAdapter: Invokes the controller method via RequestMappingHandlerAdapter. Resolves method parameters (@PathVariable, @RequestParam, @RequestBody using HttpMessageConverter like Jackson MappingJackson2HttpMessageConverter to deserialize JSON to POJO). 6) Controller Execution: Controller method executes business logic and returns result. 7) Response Serialization: For @RestController / @ResponseBody, HttpMessageConverter serializes the return object directly to HTTP response stream (JSON/XML) with status code (e.g. 200 OK). 8) Post-handle & Completion: Executes interceptor postHandle() and afterCompletion() callbacks for cleanup and metrics.'
        },
        {
            'id': 'ts33', 'questionType': 'THEORY', 'difficulty': 'MEDIUM', 'category': 'JAVA_BACKEND',
            'title': 'Global Exception Handling and RFC 7807 Problem Details in Spring Boot 3',
            'tags': ['spring-boot', 'exception-handling', 'rest', 'problemdetails'],
            'hints': ['@RestControllerAdvice, @ExceptionHandler, ProblemDetail, RFC 7807'],
            'description': 'How do you design a centralized, production-grade exception handling architecture in Spring Boot? Explain @RestControllerAdvice and how Spring Boot 3 implements RFC 7807 ProblemDetail specifications.',
            'answer': 'Centralized Exception Handling: Uses @RestControllerAdvice to intercept exceptions thrown across all controllers. Annotate handler methods with @ExceptionHandler(SpecificException.class) and return appropriate HTTP status codes (400 for validation, 404 for not found, 409 for conflicts, 500 for unhandled errors). RFC 7807 ProblemDetail in Spring 6 / Boot 3: Standardizes REST API error responses across the industry: { "type": "https://api.example.com/errors/not-found", "title": "Resource Not Found", "status": 404, "detail": "User with id 42 does not exist", "instance": "/api/users/42" }. Spring Boot 3 provides ProblemDetail.forStatusAndDetail(HttpStatus.NOT_FOUND, ex.getMessage()). Set spring.mvc.problemdetails.enabled=true to automatically format built-in Spring validation and web exceptions into RFC 7807 format. Extend ResponseEntityExceptionHandler to override standard Spring MVC error formatting consistently.'
        },
        {
            'id': 'ts34', 'questionType': 'THEORY', 'difficulty': 'MEDIUM', 'category': 'JAVA_BACKEND',
            'title': 'Hibernate Entity Lifecycle States: Transient, Managed, Detached, Removed',
            'tags': ['jpa', 'hibernate', 'entity-lifecycle', 'persistence-context'],
            'hints': ['transient, managed/persistent, detached, removed, EntityManager flush'],
            'description': 'What are the four entity lifecycle states in JPA and Hibernate? How do EntityManager methods (persist, merge, remove, detach, clear) transition entities between these states?',
            'answer': 'The four JPA entity states: 1) Transient: Newly created Java object (new User()). Not associated with any Hibernate Session/EntityManager; has no database identifier (ID is null). 2) Managed (Persistent): Associated with an active Persistence Context and has a DB identifier. Any property changes made to a managed entity are automatically tracked by Hibernate dirty checking and synchronized to the database upon transaction commit/flush without calling save(). Transitions: em.persist(transientObj), em.find(), or JPQL query. 3) Detached: Previously managed entity whose Session/EntityManager was closed, cleared (em.clear()), or explicitly detached (em.detach(obj)). Retains its DB identifier, but changes are NOT tracked or flushed to the DB. Re-attached via em.merge(detachedObj) (returns a new managed copy). 4) Removed: Marked for deletion via em.remove(managedObj). The SQL DELETE is executed on flush/commit.'
        },
        {
            'id': 'ts35', 'questionType': 'THEORY', 'difficulty': 'HARD', 'category': 'JAVA_BACKEND',
            'title': 'Hibernate First-Level (Session) vs Second-Level (Process) Cache Architecture',
            'tags': ['jpa', 'hibernate', 'cache', 'l1-l2-cache', 'redis'],
            'hints': ['Session cache, RegionFactory, Ehcache/Redis, Query Cache, concurrency strategy'],
            'description': 'Compare Hibernate First-Level (L1) and Second-Level (L2) caches. How does L2 caching work with distributed caches like Redis or Ehcache, and what is the role of the Query Cache?',
            'answer': 'First-Level Cache (L1): Mandatory and enabled by default. Bound strictly to the current EntityManager/Session. Scoped to a single thread/transaction. Ensures repeat reads within the same transaction return the identical Java instance (repeatable read in-memory) without querying the database twice. Destroyed when the Session is closed. Second-Level Cache (L2): Optional and scoped across all Sessions in an ApplicationContext or clustered across nodes (using Ehcache, Infinispan, or Redis via Redisson). Entities must be marked with @Cacheable and @org.hibernate.annotations.Cache(usage = CacheConcurrencyStrategy.READ_WRITE). Stores entity data in a dehydrated, disaggregated format (array of primitive values) keyed by entity ID. Query Cache: Caches the results of specific JPQL queries (stores only entity IDs matching the query). When executed, Hibernate checks query cache for IDs, then resolves entity data from L2 cache. Warning: Query cache must be used cautiously because any insert/update/delete on the underlying table invalidates all cached queries for that entity.'
        },
        {
            'id': 'ts36', 'questionType': 'THEORY', 'difficulty': 'MEDIUM', 'category': 'JAVA_BACKEND',
            'title': 'Resolving JPA N+1 Query Problem: JOIN FETCH vs @EntityGraph vs @BatchSize',
            'tags': ['jpa', 'hibernate', 'n-plus-1', 'performance', 'query-optimization'],
            'hints': ['N+1 queries, JOIN FETCH, @EntityGraph, @BatchSize, Cartesian product'],
            'description': 'What is the JPA N+1 query problem? Contrast the three primary remediation strategies: JOIN FETCH, JPA 2.1 @EntityGraph, and Hibernate @BatchSize, and explain when to use each.',
            'answer': 'The N+1 Problem: Occurs when querying a collection of N parent entities (e.g., 50 Orders) triggers 1 initial query to load parents, followed by N separate individual SQL queries to fetch child relationships (OrderItems) as each parent is accessed, resulting in 1 + N = 51 database queries. Solutions: 1) JOIN FETCH (JPQL): SELECT o FROM Order o JOIN FETCH o.items. Executes a single SQL inner/left join fetching parents and children together. Caution: Joining multiple @OneToMany collections causes a Cartesian Product (MultipleBagFetchException); paginate with care as in-memory pagination warning can occur. 2) JPA @EntityGraph: Declarative fetch plan: @EntityGraph(attributePaths = {"items", "customer"}). Overrides lazy-loading dynamically per repository method without altering entity model definitions. 3) Hibernate @BatchSize: Annotate collection with @BatchSize(size = 25). Instead of 1 query per parent, Hibernate batches child loads using WHERE order_id IN (?, ?, ..., ?). Reduces 50 queries down to 2 queries. Best choice when fetching multiple independent child collections where JOIN FETCH cannot be used due to Cartesian product.'
        },
        {
            'id': 'ts37', 'questionType': 'THEORY', 'difficulty': 'MEDIUM', 'category': 'JAVA_BACKEND',
            'title': 'Optimistic Locking (@Version) vs Pessimistic Locking in Spring Data JPA',
            'tags': ['jpa', 'concurrency', 'optimistic-locking', 'pessimistic-locking', 'transactions'],
            'hints': ['@Version, OptimisticLockException, PESSIMISTIC_WRITE, SELECT FOR UPDATE'],
            'description': 'Compare Optimistic and Pessimistic Locking in Spring Data JPA. When would you use @Version optimistic concurrency control versus LockModeType.PESSIMISTIC_WRITE (SELECT FOR UPDATE)?',
            'answer': 'Optimistic Locking (@Version): Assumes concurrent transaction conflicts are rare. Adds an integer or timestamp @Version field to the entity. When updating, Hibernate executes: UPDATE account SET balance = 500, version = version + 1 WHERE id = 1 AND version = 2. If another transaction updated the row in between, the WHERE version = 2 matches 0 rows, and Hibernate immediately throws OptimisticLockException. Advantage: No database locks held; maximum throughput for read-heavy and moderate-write systems. Requires application-level retry logic. Pessimistic Locking (PESSIMISTIC_WRITE): Assumes concurrent conflicts are frequent. Acquires an exclusive database lock on the row immediately upon reading: SELECT * FROM account WHERE id = 1 FOR UPDATE. Other concurrent transactions attempting to read (with lock) or write are blocked by the database engine until the locking transaction commits or rolls back. Use Cases: High-contention financial ledger mutations, seat reservation systems, or inventory flash sales where retrying optimistic conflicts repeatedly would cause starvation.'
        },
        {
            'id': 'ts38', 'questionType': 'THEORY', 'difficulty': 'MEDIUM', 'category': 'JAVA_BACKEND',
            'title': 'Hibernate Automatic Dirty Checking Mechanism',
            'tags': ['hibernate', 'jpa', 'dirty-checking', 'persistence-context'],
            'hints': ['snapshot array, flush, transaction commit, save() unnecessary'],
            'description': 'How does Hibernate automatic dirty checking work? Why is calling repository.save(entity) inside a @Transactional service method redundant, and what are the performance implications?',
            'answer': 'Dirty Checking Mechanism: When an entity is loaded from the database (via findById() or JPQL query), Hibernate creates two objects in the Persistence Context (Session): 1) The managed entity instance returned to application code, and 2) A loaded-state snapshot array storing the exact property values as retrieved from the database. When the transaction commits or EntityManager.flush() is triggered, Hibernate compares the current field values of each managed entity with its snapshot array. If any field differs, Hibernate automatically generates and executes an optimized SQL UPDATE statement containing only the modified table columns (or all columns if dynamic-update is false). Why save() is Redundant: In a @Transactional method, any mutations on managed entities are flushed automatically on commit; calling repository.save() is unnecessary and can cause redundant method calls. Performance Tip: For read-only operations, use @Transactional(readOnly = true) or session.setReadOnly(entity, true). Hibernate skips snapshot creation and dirty checking comparison, saving substantial CPU cycles and memory.'
        },
        {
            'id': 'ts39', 'questionType': 'THEORY', 'difficulty': 'EASY', 'category': 'JAVA_BACKEND',
            'title': 'Mockito @Mock vs @Spy and Argument Captors',
            'tags': ['testing', 'mockito', 'unit-testing', 'junit5'],
            'hints': ['@Mock empty shell, @Spy real instance, doReturn vs when, ArgumentCaptor'],
            'description': 'What is the difference between @Mock and @Spy in Mockito? Why must you use doReturn().when() instead of when().thenReturn() on spies, and how do ArgumentCaptors verify complex method invocations?',
            'answer': '@Mock: Creates a complete dummy/stub implementation (empty proxy shell) of a class or interface. No real code is executed; all methods return default values (null, 0, false, empty collection) unless explicitly stubbed using when().thenReturn(). @Spy: Wraps a real object instance. By default, calling any method on a spy delegates to the REAL implementation. You only stub specific methods while letting all other methods run real business logic. Why doReturn().when() on Spies: If you write when(spy.calculate()).thenReturn(10), Mockito must execute spy.calculate() once during the when() evaluation, running the real method (which could throw NullPointerException or produce side effects!). Writing doReturn(10).when(spy).calculate() intercepts the call before execution, safely overriding the return value. ArgumentCaptor: Used with verify() to capture arguments passed into collaborator methods: ArgumentCaptor<EmailRequest> captor = ArgumentCaptor.forClass(EmailRequest.class); verify(emailService).send(captor.capture()); assertEquals("welcome", captor.getValue().getSubject()). Validates asynchronously constructed payloads.'
        },
        {
            'id': 'ts40', 'questionType': 'THEORY', 'difficulty': 'MEDIUM', 'category': 'JAVA_BACKEND',
            'title': 'Spring Boot Test Slices: @SpringBootTest vs @WebMvcTest vs @DataJpaTest',
            'tags': ['spring-boot', 'testing', 'test-slices', 'mock-mvc'],
            'hints': ['full context vs sliced context, @WebMvcTest mock controllers, @DataJpaTest entity tests'],
            'description': 'Explain Spring Boot Test Slices. Contrast @SpringBootTest, @WebMvcTest, and @DataJpaTest in terms of bootstrap speed, context footprint, and testing scope.',
            'answer': 'Spring Boot Test Slices optimize test execution speed by initializing only the subset of the ApplicationContext required for testing a specific architectural layer: 1) @SpringBootTest: Full Integration Test. Bootstraps the entire Spring ApplicationContext, scanning all components, services, repositories, and configurations. Slowest to start (several seconds), consumes highest memory, but provides complete end-to-end integration fidelity. Can start embedded server via webEnvironment = RANDOM_PORT with TestRestTemplate / WebTestClient. 2) @WebMvcTest: Web Layer Slice. Focuses strictly on the Spring MVC controller layer. Only boots @Controller, @ControllerAdvice, filters, and WebMvcConfigurer; does NOT load @Service, @Component, or @Repository beans. Collaborating services must be mocked using @MockBean. Uses MockMvc to verify HTTP endpoints, serialization, validation, and status codes in milliseconds. 3) @DataJpaTest: Persistence Layer Slice. Boots only JPA repositories, entities, and EntityManager. Configures an embedded in-memory database (or Testcontainers) and wraps each test in a transaction that automatically rolls back at test completion, ensuring test isolation.'
        },
        {
            'id': 'ts41', 'questionType': 'THEORY', 'difficulty': 'MEDIUM', 'category': 'JAVA_BACKEND',
            'title': 'Integration Testing with Testcontainers in Spring Boot',
            'tags': ['testing', 'testcontainers', 'docker', 'integration-testing', 'spring-boot'],
            'hints': ['@Testcontainers, @Container, DynamicPropertyRegistry, eliminating H2 drift'],
            'description': 'Why has Testcontainers replaced in-memory databases like H2 for modern integration testing? How do @ServiceConnection (Spring Boot 3.1+) and DynamicPropertySource configure dynamic container credentials?',
            'answer': 'Why H2 is an Anti-Pattern for Production Testing: In-memory databases (H2, HSQLDB) have subtle syntax, function, dialect, and locking differences from production databases (PostgreSQL, MySQL, Oracle). H2 does not support native JSONB operators, window functions, stored procedures, or specific constraint behaviors, creating "it worked in H2 but failed in production PostgreSQL" bugs. Testcontainers: Programmatically spins up real Docker containers (PostgreSQL, Kafka, Redis, LocalStack) during test lifecycle. Configuration in Spring Boot 3.1+: Use @ServiceConnection: @Container @ServiceConnection static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:16-alpine"); Spring Boot automatically establishes JDBC URL, username, password, and HikariCP connection properties without manual configuration. Legacy / General Approach: Use @DynamicPropertySource: static void configureProperties(DynamicPropertyRegistry registry) { registry.add("spring.datasource.url", postgres::getJdbcUrl); } Guarantees 100% environment parity with production.'
        },
        {
            'id': 'ts42', 'questionType': 'THEORY', 'difficulty': 'HARD', 'category': 'JAVA_BACKEND',
            'title': 'Troubleshooting Spring Boot High CPU and Thread Dumps in Production',
            'tags': ['production', 'troubleshooting', 'thread-dump', 'high-cpu', 'performance'],
            'hints': ['top -H, printf %x, jstack, thread states (RUNNABLE, BLOCKED, WAITING), infinite loops'],
            'description': 'A Spring Boot microservice in production experiences 100% CPU utilization. Walk me through the step-by-step diagnostic procedure using Linux CLI tools and JVM thread dumps to pinpoint the exact line of code causing the spike.',
            'answer': 'Step-by-Step Diagnostic Procedure: 1) Identify High-CPU Process: Run top to find the JVM process ID (PID, e.g. 12345). 2) Find Culprit Thread: Run top -H -p 12345 to inspect all threads within the process sorted by CPU usage. Note the Linux thread ID (TID) consuming the highest CPU (e.g. TID 12399). 3) Convert TID to Hexadecimal: Run printf "%x\\n" 12399 -> outputs 306f. 4) Capture JVM Thread Dumps: Take 3 consecutive thread dumps spaced 5-10 seconds apart to verify thread progression: jcmd 12345 Thread.dump_to_file /tmp/threads.tdump or jstack -l 12345 > /tmp/dump1.txt. 5) Correlate in Dump: Search the thread dump for nid=0x306f (the hex TID). 6) Analyze Thread State: If the thread is in RUNNABLE state and all 3 dumps show the same execution stack trace (e.g., at com.app.service.BillingService.calculate(BillingService.java:142)), you have located an infinite loop, non-terminating recursion, or regex catastrophic backtracking. If threads are BLOCKED waiting on a lock, inspect who holds the monitor.'
        },
        {
            'id': 'ts43', 'questionType': 'THEORY', 'difficulty': 'HARD', 'category': 'JAVA_BACKEND',
            'title': 'Diagnosing and Fixing Memory Leaks in Spring Boot Applications',
            'tags': ['jvm', 'memory-leak', 'heap-dump', 'eclipse-mat', 'production'],
            'hints': ['OutOfMemoryError, -XX:+HeapDumpOnOutOfMemoryError, Eclipse MAT, GC Roots, Dominator Tree'],
            'description': 'How do memory leaks occur in Java despite automatic garbage collection? How do you capture and analyze a Heap Dump using Eclipse Memory Analyzer (MAT) to identify leak suspects?',
            'answer': 'How Memory Leaks Occur: A memory leak in Java is an unintended object retention: objects that are no longer needed by application logic remain reachable from Garbage Collection Roots (GC Roots), preventing the garbage collector from reclaiming their heap memory. Common culprits: 1) Static collections (static List/Map) accumulating objects indefinitely. 2) Unremoved ThreadLocal variables in pooled threads. 3) Unclosed resources (connections, streams). 4) Non-static inner classes retaining implicit references to enclosing instances. 5) Event listeners/observers not deregistered. Heap Dump Capture: Configure JVM flags for automatic dumps on crash: -XX:+HeapDumpOnOutOfMemoryError -XX:HeapDumpPath=/dumps/heap.hprof. For live processes: jcmd <PID> GC.heap_dump /tmp/heap.hprof. Analysis with Eclipse MAT: 1) Open heap.hprof and run "Leak Suspects Report". 2) Inspect Dominator Tree: Identifies the largest objects retaining the most memory (Retained Heap vs Shallow Heap). 3) Follow Paths to GC Roots (excluding weak/soft references): Shows the exact reference chain holding the leaked objects in memory.'
        },
        {
            'id': 'ts44', 'questionType': 'THEORY', 'difficulty': 'MEDIUM', 'category': 'JAVA_BACKEND',
            'title': 'Handling Slow Database Queries and Connection Pool Exhaustion',
            'tags': ['database', 'hikaricp', 'slow-queries', 'connection-pool', 'production'],
            'hints': ['Connection is not available, slow queries, HikariCP exhaustion, indexes, timeouts'],
            'description': 'Your application logs show "Connection is not available, request timed out after 30000ms" under heavy load. How do you determine whether the issue is pool sizing, connection leakage, or slow database queries, and how do you resolve it?',
            'answer': 'Diagnosis Workflow: 1) Check Active vs Idle Connections: Inspect HikariCP metrics (/actuator/metrics/hikaricp.connections.active and hikaricp.connections.pending). If active == maxPoolSize and pending > 0, the pool is completely exhausted. 2) Check Database Query Performance: Enable slow query logging in PostgreSQL (log_min_duration_statement = 500ms) or MySQL slow_query_log. Query pg_stat_activity to see what SQL queries are actively executing and how long they have run. 3) Check Leak Detection: Enable spring.datasource.hikari.leak-detection-threshold=5000. If queries hold connections outside of active DB work (e.g. making slow HTTP API calls inside a @Transactional method), HikariCP logs connection leak warnings with stack traces. Resolution: 1) Never perform remote network I/O inside database transactions. 2) Optimize slow queries: Add missing indexes, rewrite Cartesian joins, add pagination. 3) Lower connection timeout: Reduce connectionTimeout to 3-5 seconds so client requests fail fast rather than hanging for 30s and causing cascading thread exhaustion.'
        },
        {
            'id': 'ts45', 'questionType': 'THEORY', 'difficulty': 'MEDIUM', 'category': 'JAVA_BACKEND',
            'title': 'Spring 6 HTTP Interfaces: Declarative REST Clients with @HttpExchange',
            'tags': ['spring6', 'spring-boot3', 'http-client', 'rest-client', 'declarative'],
            'hints': ['@HttpExchange, @GetExchange, HttpServiceProxyFactory, RestClient, OpenFeign replacement'],
            'description': 'What are Spring 6 HTTP Interfaces? How do @HttpExchange annotations provide a native, declarative HTTP client in Spring Boot 3 without requiring Spring Cloud OpenFeign?',
            'answer': 'Spring Framework 6 introduced HTTP Interfaces: a native declarative HTTP client mechanism directly integrated into Spring core, eliminating the dependency on Spring Cloud OpenFeign. How it works: 1) Define Interface: Declare an interface with HTTP method annotations: @HttpExchange("/api/users") public interface UserClient { @GetExchange("/{id}") UserResponse getUserById(@PathVariable("id") Long id); @PostExchange UserResponse createUser(@RequestBody UserRequest request); } 2) Create Proxy Factory: Backed by Spring 6 RestClient or WebClient: RestClient restClient = RestClient.builder().baseUrl("https://api.example.com").build(); RestClientAdapter adapter = RestClientAdapter.create(restClient); HttpServiceProxyFactory factory = HttpServiceProxyFactory.builderFor(adapter).build(); 3) Expose Bean: UserClient client = factory.createClient(UserClient.class); Inject UserClient into services. Benefits: Native Spring support, supports synchronous (RestClient), reactive (WebClient), and virtual threads, with zero external starter dependencies.'
        }
    ],
    'MICROSERVICES': [
        {
            'id': 'tms16', 'questionType': 'THEORY', 'difficulty': 'HARD', 'category': 'JAVA_BACKEND',
            'title': 'Transactional Outbox Pattern with Change Data Capture (CDC)',
            'tags': ['microservices', 'outbox-pattern', 'cdc', 'kafka', 'debezium'],
            'hints': ['dual write problem, outbox table, Debezium, Kafka Connect, local transaction'],
            'description': 'What is the Dual-Write Problem when a microservice updates a database and publishes an event to Kafka? How does the Transactional Outbox Pattern with CDC (Debezium) guarantee eventual consistency without distributed 2PC transactions?',
            'answer': 'The Dual-Write Problem occurs when a service must perform two state changes across different systems: 1) Save business state to RDBMS, and 2) Publish event to Kafka/RabbitMQ. Since 2-Phase Commit (XA) across DB and Kafka is brittle and slow, one operation inevitably succeeds while the other fails (e.g., DB commits, but app crashes before Kafka publish, causing lost events; or event publishes, but DB transaction rolls back, publishing phantom data). Transactional Outbox Solution: 1) Outbox Table: Create an outbox table in the same relational database as the business data. 2) Atomic Commit: In a single local ACID transaction, the service writes the business entity (e.g. Order) and inserts an event record into the outbox table. Either both commit or neither does. 3) Change Data Capture (CDC): A CDC tool like Debezium monitors the database transaction log (PostgreSQL WAL, MySQL binlog) via Kafka Connect and streams outbox inserts to the target Kafka topic asynchronously. 4) Guaranteed Delivery: Provides at-least-once message delivery with zero impact on application performance and zero risk of dual-write discrepancies.'
        },
        {
            'id': 'tms17', 'questionType': 'THEORY', 'difficulty': 'HARD', 'category': 'JAVA_BACKEND',
            'title': 'Command Query Responsibility Segregation (CQRS) Architecture',
            'tags': ['microservices', 'cqrs', 'event-sourcing', 'architecture'],
            'hints': ['separate read/write models, materialized views, event-driven sync, eventual consistency'],
            'description': 'Can you explain the CQRS (Command Query Responsibility Segregation) pattern? Why and when would you separate read and write models in a microservices system, and how do you handle eventual consistency?',
            'answer': 'CQRS splits application architecture into two distinct pipelines: 1) Command Model (Write): Optimizes for complex business domain logic, validation, state mutations, and transactional integrity (often normalized relational DB). Handles commands (CreateOrder, CancelOrder) returning success/acknowledgment without heavy query data. 2) Query Model (Read): Optimizes for high-throughput reads, search, and complex multi-table joins. Uses denormalized read-optimized stores (Elasticsearch for full-text search, Redis for caching, MongoDB or denormalized PostgreSQL for UI screens). Synchronization: When a command mutates state, the command service emits a domain event (OrderCreatedEvent) to Kafka. Read models listen to events and project them into materialized read views. Eventual Consistency Handling: UI handles asynchronous update latency via: 1) Optimistic UI updates. 2) Polling / Server-Sent Events / WebSockets push when projection finishes. 3) Correlation ID passing so UI knows when the write has been indexed.'
        },
        {
            'id': 'tms18', 'questionType': 'THEORY', 'difficulty': 'MEDIUM', 'category': 'JAVA_BACKEND',
            'title': 'Strangler Fig Pattern for Monolith Migration',
            'tags': ['microservices', 'strangler-fig', 'architecture', 'legacy-migration'],
            'hints': ['incremental migration, API gateway routing, feature extraction, traffic shifting'],
            'description': 'How does the Strangler Fig pattern enable risk-mitigated migration from a legacy monolithic application to microservices? What role does an API Gateway play in traffic interception and routing?',
            'answer': 'Strangler Fig pattern (named after vines that gradually envelop and replace a host tree) enables incremental, evolutionary replacement of a legacy monolith without high-risk "big bang" rewrites. Architecture: 1) Interception Layer (API Gateway / Reverse Proxy): Place an API Gateway (e.g. Spring Cloud Gateway, NGINX) in front of the existing monolith so all user traffic flows through it. 2) Feature Extraction: Select a vertical bounded context with low coupling (e.g., Notification or Review service) and implement it as a modern microservice. 3) Route Switching: Update the API Gateway routing rules: requests to /api/reviews/** route to the new microservice, while all other requests continue routing to the legacy monolith. 4) Data Migration & Sync: Synchronize data back to monolith during transition if legacy components still need read access. 5) Repeat & Deprecate: Incrementally extract services one by one until the monolith contains no functionality and can be safely decommissioned.'
        },
        {
            'id': 'tms19', 'questionType': 'THEORY', 'difficulty': 'MEDIUM', 'category': 'JAVA_BACKEND',
            'title': 'Bulkhead Pattern for Microservices Fault Isolation',
            'tags': ['microservices', 'bulkhead', 'resilience4j', 'fault-tolerance'],
            'hints': ['ship bulkhead, isolated thread pools, semaphores, cascading failure prevention'],
            'description': 'Explain the Bulkhead Pattern in microservices. How does it isolate failures and prevent a single slow or unresponsive downstream service from exhausting all thread resources and crashing the entire application?',
            'answer': 'Bulkhead Pattern (inspired by compartmentalized watertight bulkheads in ships that prevent a single hull breach from sinking the vessel) partitions application resources into isolated pools so failures remain contained. Problem: In a thread-per-request architecture with a single shared thread pool of 200 threads, if downstream Service C slows down (taking 30s per request), all 200 threads will quickly become blocked waiting on Service C. New incoming requests for unrelated Services A and B will be starved of threads and fail, causing cascading failure. Bulkhead Implementation (Resilience4j): 1) Thread Pool Bulkhead: Assigns dedicated, isolated thread pools with bounded queues per downstream dependency (e.g., Service A gets pool of 20, Service C gets pool of 10). When Service C pool fills up, only Service C requests fail fast (BulkheadFullException); Services A and B continue operating normally. 2) Semaphore Bulkhead: Uses AtomicInteger/Semaphore to limit concurrent calls without thread context-switching overhead, rejecting excess requests immediately.'
        },
        {
            'id': 'tms20', 'questionType': 'THEORY', 'difficulty': 'HARD', 'category': 'JAVA_BACKEND',
            'title': 'Service Mesh Architecture: Data Plane (Envoy) vs Control Plane (Istio)',
            'tags': ['microservices', 'service-mesh', 'istio', 'envoy', 'devops'],
            'hints': ['sidecar proxy, data plane vs control plane, mTLS, traffic management'],
            'description': 'What is a Service Mesh (e.g. Istio) and why is it used in large-scale Kubernetes microservices architectures? Differentiate the Data Plane (Envoy sidecar) from the Control Plane (Istiod).',
            'answer': 'A Service Mesh is a dedicated infrastructure layer transparently managing service-to-service communication, security, and observability across microservices without modifying application code. Data Plane (Envoy Proxies): Injected as a sidecar container inside every microservice Kubernetes Pod. All inbound and outbound network traffic is intercepted by Envoy. Responsibilities: Dynamic service discovery, load balancing, health checking, circuit breaking, retry policies, distributed tracing span generation, mutual TLS (mTLS) encryption, and metrics emission. Control Plane (Istiod): Centralized brain that manages and configures the data plane proxies. Responsibilities: Converts high-level routing rules (VirtualServices, DestinationRules) into Envoy configuration and distributes them dynamically via xDS APIs; acts as Certificate Authority (CA) issuing and rotating short-lived X.509 certificates for zero-trust mTLS encryption across all pods.'
        },
        {
            'id': 'tms21', 'questionType': 'THEORY', 'difficulty': 'MEDIUM', 'category': 'JAVA_BACKEND',
            'title': 'Maven Build Lifecycle, Dependency Mediation and Exclusions',
            'tags': ['maven', 'build', 'dependency-management', 'devops'],
            'hints': ['lifecycle phases, compile/test/package, nearest wins rule, dependencyManagement'],
            'description': 'How does the Maven build lifecycle work? Explain how Maven resolves transitive dependency conflicts using the "nearest-wins" rule, and how dependencyManagement and exclusions are used.',
            'answer': 'Maven Lifecycles: Default (build & deploy), Clean (pre-build cleanup), Site (documentation). Default Lifecycle Phases: validate -> compile -> test -> package -> verify -> install -> deploy. Each phase executes all preceding phases. Transitive Dependency Mediation ("Nearest Definition" Rule): When multiple versions of the same dependency exist in the dependency tree, Maven picks the one closest to the root pom: 1) Depth wins: If App -> Dep A (v1.0) and App -> Lib B -> Dep A (v2.0), Maven selects v1.0 because it is at depth 1. 2) Order wins if depth is equal: If App -> Lib A -> Dep C (v1.0) and App -> Lib B -> Dep C (v2.0), whichever is declared first in the pom wins. Controlling Conflicts: 1) <exclusions>: Exclude specific transitive jars inside a <dependency> block to prevent version clashes. 2) <dependencyManagement>: Centralizes and locks dependency versions across all child submodules without declaring actual dependencies.'
        },
        {
            'id': 'tms22', 'questionType': 'THEORY', 'difficulty': 'MEDIUM', 'category': 'JAVA_BACKEND',
            'title': 'Git Merge vs Rebase and Reflog Disaster Recovery',
            'tags': ['git', 'version-control', 'rebase', 'merge', 'reflog'],
            'hints': ['fast-forward, merge commit, rebase linear history, git reflog'],
            'description': 'What is the fundamental difference between git merge and git rebase? When should you avoid rebasing, and how can git reflog rescue code after an accidental hard reset or botched rebase?',
            'answer': 'Git Merge: Joins two branches by creating a new "merge commit" that has two parents. Preserves true historical context and chronological order of all commits. Safe for public/shared branches because it does not alter existing commit hashes. Drawback: Creates cluttered, non-linear history ("railroad tracks") with frequent merge commits. Git Rebase: Replays your feature branch commits onto the tip of the base branch, rewriting commit hashes to create a completely clean, linear history. Golden Rule of Rebasing: Never rebase commits that have been pushed to a public/shared branch that other developers branch off of, as rewriting public commit history forces upstream conflicts. Git Reflog (Reference Log): Git tracks every single change to HEAD (commits, checkouts, rebases, resets) in a local reflog. If a developer accidentally runs git reset --hard HEAD~3 or botches a rebase, the lost commits still exist in Git object store for ~30-90 days. Run git reflog to find the commit hash prior to the mistake (e.g., HEAD@{1}), then run git reset --hard HEAD@{1} to instantly restore the lost state.'
        },
        {
            'id': 'tms23', 'questionType': 'THEORY', 'difficulty': 'MEDIUM', 'category': 'JAVA_BACKEND',
            'title': 'Multi-Stage Docker Builds and Layer Caching for Spring Boot',
            'tags': ['docker', 'containers', 'spring-boot', 'devops'],
            'hints': ['multi-stage build, minimal JRE image, layered jar, layer caching'],
            'description': 'How do multi-stage Docker builds optimize container images for Spring Boot? Explain how Spring Boot layered JARs leverage Docker build cache to speed up CI/CD pipeline build times.',
            'answer': 'Multi-Stage Docker Builds: Separate the build environment from the runtime environment: Stage 1 (Builder): Uses full JDK and Maven/Gradle image (e.g., maven:3.9-eclipse-temurin-21) to compile source code and package JAR. Stage 2 (Runtime): Uses a minimal, hardened JRE or distroless base image (e.g., eclipse-temurin:21-jre-alpine). Only the built JAR is copied from Stage 1. Benefits: Image size drops from ~800MB to ~150MB, eliminates build tools and source code from production container, drastically reducing the security attack surface. Spring Boot Layered JARs: Spring Boot extracts JAR contents into 4 distinct layers: dependencies, spring-boot-loader, snapshot-dependencies, application. In Dockerfile, copy layers sequentially from least frequently changed to most frequently changed: COPY dependencies/ ./, then COPY application/ ./. Result: Third-party dependencies (~80MB) are cached permanently by Docker; only the application layer (~2MB) is rebuilt and uploaded during code changes, reducing CI build/push times from minutes to seconds.'
        },
        {
            'id': 'tms24', 'questionType': 'THEORY', 'difficulty': 'MEDIUM', 'category': 'JAVA_BACKEND',
            'title': 'Kubernetes Liveness and Readiness Probes with Spring Boot Actuator',
            'tags': ['kubernetes', 'probes', 'liveness', 'readiness', 'spring-boot'],
            'hints': ['liveness probe, readiness probe, /actuator/health/liveness, traffic routing'],
            'description': 'How do Kubernetes Liveness and Readiness Probes work with Spring Boot 3 Actuator health groups? What happens when each probe fails, and why is coupling a database health check to a liveness probe an anti-pattern?',
            'answer': 'Spring Boot 2.3+ natively supports Kubernetes probe health groups: 1) Liveness Probe (/actuator/health/liveness): Checks if the application process is running and not deadlocked/hung. If the liveness probe fails (returns non-200), Kubernetes kills the container and restarts the Pod. 2) Readiness Probe (/actuator/health/readiness): Checks if the application is ready to accept incoming user traffic (e.g., caches warmed, connections established). If readiness fails, Kubernetes stops routing ingress/Service traffic to the pod without killing it, allowing it time to recover. Liveness Anti-Pattern: Never include external dependencies (Database, Kafka, downstream APIs) in the Liveness Probe! If your database suffers a temporary network blip or high load, all Spring Boot pods will fail their liveness probes simultaneously, causing Kubernetes to restart all pods at once in a cascading crash loop, overwhelming the database with reconnection spikes. External dependencies belong strictly in Readiness Probes or custom HealthIndicators.'
        },
        {
            'id': 'tms25', 'questionType': 'THEORY', 'difficulty': 'MEDIUM', 'category': 'JAVA_BACKEND',
            'title': 'Blue-Green vs Canary Deployment Strategies',
            'tags': ['devops', 'deployments', 'blue-green', 'canary', 'kubernetes'],
            'hints': ['blue-green 100% traffic switch, canary progressive rollout, rollback speed'],
            'description': 'Compare Blue-Green and Canary deployment strategies in cloud-native microservices. How do they minimize downtime and risk, and what are the database migration challenges for both?',
            'answer': 'Blue-Green Deployment: Runs two identical production environments: Blue (current active version) and Green (new release). The Green environment is deployed and thoroughly smoke-tested in isolation with zero live traffic. Once verified, the load balancer/router switches 100% of live traffic from Blue to Green instantly. Advantage: Instant rollback (switch router back to Blue if issues arise). Drawback: Requires double the infrastructure capacity. Canary Deployment: Deploys the new version alongside the current version, but routes a tiny fraction of live user traffic (e.g., 2% -> 10% -> 50% -> 100%) based on IP, header, or random hash. Automated analysis monitors metrics (HTTP 5xx rate, latency, error logs). If error rates exceed thresholds, traffic automatically rolls back to the stable version. Database Migration Challenge (Both): Both versions run concurrently against the database during deployment. The database schema MUST remain backward-compatible (Expand-Contract / Parallel-Change Pattern: add new nullable columns/tables in step 1, deploy code in step 2, remove old columns in step 3). Never execute breaking schema changes (renaming/dropping active columns).'
        },
        {
            'id': 'tms26', 'questionType': 'THEORY', 'difficulty': 'HARD', 'category': 'JAVA_BACKEND',
            'title': 'Container CPU Throttling and JVM MaxRAMPercentage Tuning',
            'tags': ['docker', 'kubernetes', 'jvm', 'memory-tuning', 'cgroups'],
            'hints': ['cgroups, CFS quota, CPU throttling, MaxRAMPercentage, container aware'],
            'description': 'How does the JVM interact with Linux cgroups in Docker and Kubernetes? Why does setting strict CPU limits often lead to unexpected CPU throttling, and how do -XX:MaxRAMPercentage and -XX:InitialRAMPercentage prevent OutOfMemoryKilled (OOMKilled) containers?',
            'answer': 'JVM Container Awareness: Modern JVMs (Java 11+) read container resource limits via Linux control groups (cgroups v1/v2). Memory Tuning: By default, HotSpot JVM allocates 25% of available RAM to heap. In a Kubernetes pod with a 2GB memory limit, the default heap would be only ~500MB, leaving 1.5GB unused. Setting explicit -Xmx2g is dangerous because non-heap memory (Metaspace, Thread stacks, DirectByteBuffers, Netty, GC overhead) will push total container memory over 2GB, causing the Linux kernel OOM killer to immediately terminate the pod (OOMKilled exit code 137). Best Practice: Use percentage-based ergonomics: -XX:InitialRAMPercentage=70.0 -XX:MaxRAMPercentage=75.0, leaving 25% buffer for off-heap and OS memory. CPU Limits & Throttling Caveat: In Kubernetes, resources.limits.cpu translates to Linux CFS (Completely Fair Scheduler) period and quota (e.g. 100ms quota per 100ms window for 1.0 CPU). Multi-threaded applications like Spring Boot spike CPU across many threads simultaneously, exhausting their 100ms quota in 20ms and being forced to sleep (throttled) for the remaining 80ms, creating severe response latency spikes. Recommendation: Set high or no CPU limits while keeping CPU requests accurate.'
        },
        {
            'id': 'tms27', 'questionType': 'THEORY', 'difficulty': 'MEDIUM', 'category': 'JAVA_BACKEND',
            'title': 'Database-per-Service vs Shared-Database Pattern and Polyglot Persistence',
            'tags': ['microservices', 'database-per-service', 'architecture', 'polyglot-persistence'],
            'hints': ['loose coupling, schema changes, polyglot persistence, distributed joins'],
            'description': 'Why is the Database-per-Service pattern a fundamental tenet of microservices architecture? What architectural problems arise from the Shared-Database anti-pattern, and what is Polyglot Persistence?',
            'answer': 'Database-per-Service Pattern: Each microservice owns and encapsulates its private datastore; no other service can access the database directly. All data access occurs strictly through public APIs or domain events. Why Shared-Database is an Anti-Pattern: 1) Tight Coupling: Changes to a database table or column require coordinated deployments across multiple services. 2) Unclear Domain Ownership: Difficult to determine which service owns business validation rules on shared tables. 3) Resource Contention: A heavy analytical query in Service A can lock tables or exhaust connection pools in critical Service B. 4) Scaling Bottlenecks: Cannot scale the database independently based on specific service read/write profiles. Polyglot Persistence: Enables choosing the best storage technology tailored to each service domain: relational (PostgreSQL) for transactional financial ledgers, document (MongoDB) for flexible product catalogs, key-value (Redis) for session caching, search engine (Elasticsearch) for text search, and graph (Neo4j) for recommendation networks.'
        },
        {
            'id': 'tms28', 'questionType': 'THEORY', 'difficulty': 'HARD', 'category': 'JAVA_BACKEND',
            'title': 'Distributed Locks with Redis (Redlock Algorithm and TTL Renewal)',
            'tags': ['microservices', 'distributed-lock', 'redis', 'redlock', 'concurrency'],
            'hints': ['SETNX with TTL, UUID token, Redlock algorithm, watchdog lease renewal'],
            'description': 'How do distributed locks work using Redis? Explain why simple SETNX is insufficient, how Redisson Watchdog handles lock lease renewal, and how the multi-node Redlock algorithm prevents split-brain lock acquisition.',
            'answer': 'Single-Node Redis Lock: Must be acquired atomically using SET resource_key my_unique_token NX PX 30000 (SETNX with expiration). The random UUID token is critical: when releasing the lock, a Lua script must verify that the token in Redis matches the caller token before calling DEL, preventing a client from releasing another client lock if its own lock expired. Lock Lease Renewal (Redisson Watchdog): If a business task takes longer than the 30-second lock TTL, the lock would expire while the task is still executing, allowing another thread to acquire the lock concurrently. Redisson Watchdog runs a background timer renewing the lock TTL periodically until the owning thread explicitly unlocks. Redlock Algorithm (Multi-Node Fault Tolerance): In a Redis master-slave setup, asynchronous replication can lose locks if the master crashes before replicating the lock to the slave. Redlock uses N independent Redis masters (e.g. 5 nodes): The client attempts to acquire the lock in all N instances sequentially with a small timeout. If it successfully acquires the lock in a majority (N/2 + 1, e.g. 3 of 5) within the total validity time, the lock is acquired. If it fails, it releases locks on all nodes.'
        }
    ],
    'KAFKA': [
        {
            'id': 'tk16', 'questionType': 'THEORY', 'difficulty': 'MEDIUM', 'category': 'JAVA_BACKEND',
            'title': 'Kafka Idempotent Producer Mechanics and Sequence Numbers',
            'tags': ['kafka', 'producer', 'idempotence', 'ordering'],
            'hints': ['enable.idempotence=true, Producer ID (PID), sequence number, retry duplicates'],
            'description': 'How does Kafka Idempotent Producer ensure exactly-once delivery semantics per partition without application-level deduplication? Explain the roles of Producer ID (PID) and monotonic sequence numbers.',
            'answer': 'Problem without Idempotence: When a producer sends a batch, the broker commits the records to the partition log and sends an ACK. If a network blip drops the ACK, the producer assumes failure and retries. The broker receives the batch again, causing duplicate records in the partition log. Idempotent Producer Solution (enable.idempotence=true, default since Kafka 3.0): 1) Producer ID (PID): Upon startup, the producer is assigned a unique 64-bit PID by the transaction coordinator broker. 2) Sequence Numbers: For each partition, the producer maintains a monotonically increasing 32-bit sequence number starting at 0 for every record batch. 3) Broker Verification: The partition leader broker tracks the highest sequence number committed for each PID. When a batch arrives: If sequence_number == last_seq + 1: Broker writes to log and updates last_seq. If sequence_number <= last_seq: Broker detects duplicate, discards message payload to prevent duplication, but returns successful ACK so producer stops retrying. If sequence_number > last_seq + 1: Broker detects gap (out-of-order message), throws OutOfOrderSequenceException. Guarantees message ordering and zero duplicates per partition across producer retries.'
        },
        {
            'id': 'tk17', 'questionType': 'THEORY', 'difficulty': 'HARD', 'category': 'JAVA_BACKEND',
            'title': 'Kafka Consumer Rebalance: Eager vs Cooperative Sticky Protocol',
            'tags': ['kafka', 'consumer', 'rebalance', 'cooperative-sticky'],
            'hints': ['stop-the-world, partition revocation, CooperativeStickyAssignor, incremental rebalance'],
            'description': 'What triggers a Kafka consumer group rebalance? Compare the legacy Eager Rebalance protocol with the modern Cooperative Sticky Rebalance protocol and explain why cooperative rebalancing prevents massive latency spikes.',
            'answer': 'Rebalance Triggers: 1) A new consumer joins the group. 2) A consumer leaves or crashes (misses heartbeat within session.timeout.ms or max.poll.interval.ms exceeded). 3) Partitions are added to a subscribed topic. Eager Rebalance Protocol (Legacy): When a rebalance triggers, all consumers in the group revoke all assigned partitions simultaneously (Stop-the-World). No consumer processes any messages until the group coordinator receives join requests and distributes assignments. If a cluster has 1,000 partitions across 50 consumers, processing freezes completely for seconds or minutes, and caches are lost. Cooperative Sticky Rebalance Protocol (CooperativeStickyAssignor): Incremental, non-blocking protocol: 1) Phase 1: Consumers report current assignments without revoking partitions; consumers continue processing unaffected partitions without pause. 2) Phase 2: The group leader calculates changes and only revokes partitions that must migrate to a different consumer. 3) Phase 3: Revoked partitions are reassigned to their new owners. Result: Unaffected consumers experience zero downtime, preventing throughput collapse and latency spikes.'
        },
        {
            'id': 'tk18', 'questionType': 'THEORY', 'difficulty': 'MEDIUM', 'category': 'JAVA_BACKEND',
            'title': 'Kafka In-Sync Replicas (ISR), acks=all and min.insync.replicas',
            'tags': ['kafka', 'isr', 'replication', 'high-availability'],
            'hints': ['acks=all, min.insync.replicas, replication.factor=3, NotEnoughReplicasException'],
            'description': 'How do Kafka replication and In-Sync Replicas (ISR) work? What is the critical interplay between producer acks=all and broker min.insync.replicas to guarantee zero message loss?',
            'answer': 'Kafka partition replication: Each topic partition has one Leader replica (handles all writes and reads) and N-1 Follower replicas (replicate log entries from leader). In-Sync Replicas (ISR): The set of replicas that are fully caught up with the leader partition log within replica.lag.time.max.ms (default 30s). Producer acks Setting: 1) acks=0: Producer does not wait for any ACK (fastest, high loss risk). 2) acks=1: Leader writes to local log and ACKs immediately without waiting for followers (if leader crashes before replication, data is lost). 3) acks=all (-1): Leader waits until all currently in-sync replicas acknowledge the write. The Crucial Zero-Data-Loss Rule: Setting acks=all ALONE does not prevent data loss if the ISR shrinks to just the leader! If 2 followers crash and ISR=[Leader], acks=all succeeds with only 1 write; if leader then crashes, data is lost. Solution: Set replication.factor=3, acks=all, AND min.insync.replicas=2. Now, if the ISR drops below 2, the broker rejects writes and throws NotEnoughReplicasException, guaranteeing at least 2 synchronized copies exist before acknowledging success.'
        },
        {
            'id': 'tk19', 'questionType': 'THEORY', 'difficulty': 'MEDIUM', 'category': 'JAVA_BACKEND',
            'title': 'Kafka Log Compaction and Tombstone Records',
            'tags': ['kafka', 'log-compaction', 'tombstone', 'storage'],
            'hints': ['cleanup.policy=compact, head vs tail, tombstone null payload, state stores'],
            'description': 'How does Kafka Log Compaction work? What are tombstone records, and how does compacted topic retention differ from time-based deletion for event-sourced systems and state restores?',
            'answer': 'Time-Based Deletion (cleanup.policy=delete, default): Deletes log segments older than log.retention.hours (e.g. 7 days). Log Compaction (cleanup.policy=compact): Retains the most recent message value for each key indefinitely within the partition log. How Log Cleaner Works: A partition log has two regions: 1) Clean (Head): Older segments already compacted; exactly one latest record per key exists. 2) Dirty (Tail): Newly appended records; may contain duplicate keys. Background cleaner threads scan dirty segments and purge older duplicate records for the same key, keeping only the record with highest offset. Tombstone Record: In a compacted topic, deleting a key requires publishing a record with the target key and a null payload (tombstone). The cleaner retains the tombstone for delete.retention.ms so downstream consumers observe the deletion, then permanently deletes the key from disk. Use Cases: Changelogs for Kafka Streams KTables, database CDC snapshots (Debezium), user profile state stores where consumers can restore current state from offset 0.'
        },
        {
            'id': 'tk20', 'questionType': 'THEORY', 'difficulty': 'MEDIUM', 'category': 'JAVA_BACKEND',
            'title': 'Kafka Schema Registry and Compatibility Evolution Modes',
            'tags': ['kafka', 'schema-registry', 'avro', 'schema-evolution'],
            'hints': ['BACKWARD, FORWARD, FULL, NONE, schema ID in payload, breaking changes'],
            'description': 'Why is Confluent Schema Registry used with Apache Kafka? Explain the schema evolution compatibility modes (BACKWARD, FORWARD, FULL) and how schema IDs are prepended to message payloads.',
            'answer': 'Why Schema Registry: Kafka payloads are arbitrary byte arrays. If a producer publishes JSON with renamed fields, downstream consumers fail with deserialization errors. Schema Registry enforces schema contracts (Avro/Protobuf/JSON Schema) at publish time. Payload Optimization: Rather than embedding the full schema in every message (adding kilobytes of overhead), the serializer registers the schema with Schema Registry, receives a unique 4-byte Schema ID, and prepends magic byte (0) + 4-byte Schema ID to the binary payload (5 bytes overhead). Consumers read the ID, fetch the schema once from registry, and cache it. Compatibility Modes: 1) BACKWARD (default): Consumers using the new schema can read data written with the previous schema (allows adding optional fields with defaults or deleting fields). Consumers upgraded first. 2) FORWARD: Data written with the new schema can be read by consumers using the previous schema (allows adding fields or deleting optional fields). Producers upgraded first. 3) FULL: Both Backward and Forward compatible (can upgrade producers or consumers in any order).'
        },
        {
            'id': 'tk21', 'questionType': 'THEORY', 'difficulty': 'MEDIUM', 'category': 'JAVA_BACKEND',
            'title': 'Diagnosing and Mitigating Kafka Consumer Lag in Production',
            'tags': ['kafka', 'consumer-lag', 'monitoring', 'performance'],
            'hints': ['Log End Offset, Current Offset, kafka-consumer-groups.sh, partition bottleneck'],
            'description': 'What is Kafka Consumer Lag, how is it measured, and what are the root causes when consumer lag spikes in production? What concrete remediation steps do you take?',
            'answer': 'Consumer Lag Definition: The difference between the latest offset written to a partition (Log End Offset - LEO) and the current offset committed by the consumer group (Current Offset): Lag = LEO - Current Offset. Represents the backlog of unread messages. Measurement: Monitored via Prometheus (kafka_consumergroup_lag metric), Burrow, or CLI: kafka-consumer-groups.sh --bootstrap-server localhost:9092 --describe --group my-group. Root Causes & Solutions: 1) Consumer Thread Starvation / Slow Processing: Consumer blocks on slow external DB or HTTP API calls. Solution: Increase concurrency within consumer via worker thread pools, batch DB writes, or optimize downstream call latency. 2) Insufficient Consumer Instances: Number of consumers is less than partition count. Solution: Scale consumer group pods up to match partition count (a partition can only be consumed by 1 consumer in a group). 3) Partition Bottleneck: Hot key causing uneven partition distribution. Solution: Improve key hashing or add partitions. 4) Consumer Dying & Rebalancing: Heavy processing causes poll() interval to exceed max.poll.interval.ms, triggering rebalance. Solution: Increase max.poll.interval.ms or decrease max.poll.records.'
        },
        {
            'id': 'tk22', 'questionType': 'THEORY', 'difficulty': 'HARD', 'category': 'JAVA_BACKEND',
            'title': 'Kafka Topic Partition Reassignment and Cluster Scaling',
            'tags': ['kafka', 'scaling', 'partition-reassignment', 'cluster-ops'],
            'hints': ['kafka-reassign-partitions.sh, throttle replication, adding brokers, lead imbalance'],
            'description': 'How do you scale an Apache Kafka cluster by adding new brokers? How do you reassign topic partitions to new brokers without overwhelming cluster network bandwidth?',
            'answer': 'When new broker nodes are added to an existing Kafka cluster, existing topic partitions do not automatically redistribute to the new brokers; all existing data remains on the original brokers. Partition Reassignment Workflow: 1) Generate Plan: Create topics.json and run kafka-reassign-partitions.sh --generate with candidate broker list to generate a balanced partition replica map across all brokers. 2) Execute with Bandwidth Throttling: Run kafka-reassign-partitions.sh --execute with a replication throttle (e.g., --throttle 50000000 = 50 MB/s). Throttling is critical: copying gigabytes of replica logs without a throttle will saturate inter-broker network links, causing healthy consumers and producers to time out. 3) Monitor Progress: Check status with --verify. 4) Clean Up Throttles: Once complete, run --verify without throttle to remove dynamic broker replication quota configurations. 5) Preferred Replica Election: Trigger kafka-leader-election.sh to balance partition leadership evenly across the expanded cluster.'
        },
        {
            'id': 'tk23', 'questionType': 'THEORY', 'difficulty': 'HARD', 'category': 'JAVA_BACKEND',
            'title': 'Kafka Transactions with Spring: @Transactional and TransactionalId',
            'tags': ['kafka', 'transactions', 'spring-kafka', 'exactly-once'],
            'hints': ['TransactionalId, 2-phase commit, read_committed, ChainedKafkaTransactionManager'],
            'description': 'How does Spring Kafka implement distributed transactions across consume-process-produce loops? Explain the role of TransactionalId, the Transaction Coordinator, and the read_committed isolation level.',
            'answer': 'Kafka Transactions (Exactly-Once Processing in consume-process-produce loops): Coordinates atomic writes across multiple topic partitions and consumer offset commits. 1) TransactionalId: The producer is configured with a persistent transactional.id (e.g. order-tx-1). The Transaction Coordinator broker maps this ID to an internal PID and fences out zombie producers with older epochs. 2) Two-Phase Commit on Kafka: 1) Producer calls beginTransaction(). 2) Sends transformed messages to target topics. 3) Sends consumer offset commits to the transaction coordinator via sendOffsetsToTransaction(). 4) Calls commitTransaction(): Coordinator writes PREPARE_COMMIT marker to the internal __transaction_state topic, writes COMMIT markers into target partitions, and commits offsets. 3) Consumer Isolation (isolation.level=read_committed): Downstream consumers configure isolation.level=read_committed. The consumer buffer holds incoming records until the COMMIT marker is encountered, completely hiding aborted or uncommitted messages from application code.'
        }
    ],
    'DESIGN': [
        {
            'id': 'td19', 'questionType': 'THEORY', 'difficulty': 'MEDIUM', 'category': 'DESIGN',
            'title': 'B-Tree vs Hash Index Data Structures in Relational Databases',
            'tags': ['database', 'indexing', 'b-tree', 'hash-index', 'sql'],
            'hints': ['sorted leaf nodes, O(log N) vs O(1), range queries, equality checks'],
            'description': 'Compare B-Tree (B+Tree) and Hash Index data structures in relational databases like PostgreSQL and MySQL. Why are B-Trees the default index type, and when would you choose a Hash index?',
            'answer': 'B-Tree (B+Tree) Index (Default): Self-balancing multi-way search tree. All data pointers/rows are stored in sorted order at leaf nodes connected by a doubly-linked list. Time complexity: O(log N) for lookups, insertions, and deletions. Strengths: Outstanding for range queries (BETWEEN, <, >, <=, >=), prefix pattern matching (LIKE \'smith%\'), ORDER BY sorting without extra sort steps, and MIN()/MAX() lookups. Hash Index: Uses a hash table mapping hashed column values to bucket pointers. Time complexity: O(1) average lookup for exact equality (= or IN). Weaknesses: Completely useless for range queries, partial prefix searches, or sorting because hash function destroys ordering. Why B-Trees are Default: Real-world queries frequently combine equality, range, sorting, and pagination. B-Tree handles all query patterns efficiently with predictable O(log N) disk page reads, whereas Hash indexes only accelerate exact equality lookups.'
        },
        {
            'id': 'td20', 'questionType': 'THEORY', 'difficulty': 'MEDIUM', 'category': 'DESIGN',
            'title': 'Clustered vs Non-Clustered Indexes and Physical Table Layout',
            'tags': ['database', 'indexes', 'clustered-index', 'storage'],
            'hints': ['physical sorting, leaf page holds row data, primary key, pointer lookup'],
            'description': 'What is the architectural difference between a Clustered Index and a Non-Clustered (Secondary) Index? How does the storage engine physically store data rows, and why can a table have only one clustered index?',
            'answer': 'Clustered Index: Determines the physical order of actual table data on disk. Leaf nodes of the B+Tree contain the complete data rows (in MySQL InnoDB, the Primary Key is always the Clustered Index). Why only one: Physical data on disk can only be stored in one physical order (like names sorted alphabetically in a telephone directory). Non-Clustered (Secondary) Index: A separate, independent B+Tree structure whose leaf nodes do NOT contain full table rows. Instead, leaf nodes contain index key values and a locator/pointer back to the row: 1) In PostgreSQL / heap tables: A physical Tuple ID (ctid - block and offset). 2) In MySQL InnoDB: The primary key value. Double Lookup (Index Lookup): Querying by secondary index navigates the secondary B+Tree to find the primary key, then navigates the clustered B+Tree to fetch row data (avoided if the query is a "Covering Index" where all requested columns reside inside the secondary index itself).'
        },
        {
            'id': 'td21', 'questionType': 'THEORY', 'difficulty': 'MEDIUM', 'category': 'DESIGN',
            'title': 'Composite Index Column Ordering and Leftmost Prefix Rule',
            'tags': ['database', 'composite-index', 'query-optimization', 'sql'],
            'hints': ['INDEX(A, B, C), leftmost prefix, cardinality, range condition stops index'],
            'description': 'How does the Leftmost Prefix Rule govern composite (multi-column) indexes in SQL? If an index is defined on (status, created_at, user_id), which WHERE clauses can utilize the index and which cannot?',
            'answer': 'Composite Index (A, B, C) stores keys sorted first by A, then by B within equal A, and by C within equal (A, B). Leftmost Prefix Rule: The database query planner can only utilize the index if the query constraints begin with the leftmost column of the index and continue contiguously. Example on INDEX(status, created_at, user_id): 1) Uses Index Fully: WHERE status = \'ACTIVE\' AND created_at = \'2026-01-01\' AND user_id = 5. 2) Uses Index Partially: WHERE status = \'ACTIVE\' AND created_at = \'2026-01-01\' (uses A, B); WHERE status = \'ACTIVE\' (uses A). 3) Range Stoppage Rule: In WHERE status = \'ACTIVE\' AND created_at > \'2026-01-01\' AND user_id = 5, the index uses status (equality) and created_at (range), but stops utilizing index for user_id because created_at is a range comparison. 4) Cannot Use Index: WHERE created_at = \'2026-01-01\' or WHERE user_id = 5 (missing leftmost column status; engine must fall back to full table scan). Column ordering principle: Put highest equality selectivity (cardinality) columns first, range columns last.'
        },
        {
            'id': 'td22', 'questionType': 'THEORY', 'difficulty': 'MEDIUM', 'category': 'DESIGN',
            'title': 'Query Execution Plan Analysis: Index Scan vs Seq Scan',
            'tags': ['database', 'explain-analyze', 'performance', 'indexing'],
            'hints': ['EXPLAIN ANALYZE, Seq Scan, Index Scan, Index Only Scan, Bitmap Heap Scan'],
            'description': 'How do you analyze a database query execution plan using EXPLAIN ANALYZE? Contrast Sequential Scan, Index Scan, Index Only Scan, and Bitmap Heap Scan.',
            'answer': 'EXPLAIN shows the query planner execution strategy and estimated cost; EXPLAIN ANALYZE actually executes the query and reports true runtime in milliseconds, actual row counts, and loops. Scan Types: 1) Sequential Scan (Full Table Scan): Reads every page and row in the table sequentially. Selected when table is small or query returns a large percentage (>15-20%) of rows where random disk I/O would be slower than sequential read. 2) Index Scan: Traverses B-Tree index to find matching keys, then fetches corresponding row data from table heap pages using disk pointers. Fast for low-volume row lookups, but incurs random I/O per row. 3) Index Only Scan: The ultimate optimization; all columns in SELECT and WHERE exist inside the index itself. Engine reads only the index without touching table heap pages. 4) Bitmap Index Scan / Bitmap Heap Scan: Engine reads matching pointers from index, creates a memory bitmap of matching disk pages, and reads each heap page only once sequentially, balancing random and sequential I/O for moderate selectivity queries.'
        },
        {
            'id': 'td23', 'questionType': 'THEORY', 'difficulty': 'MEDIUM', 'category': 'DESIGN',
            'title': 'Database Normalization (1NF to BCNF) and Strategic Denormalization',
            'tags': ['database', 'normalization', 'denormalization', 'architecture'],
            'hints': ['1NF atomic, 2NF partial dependency, 3NF transitive dependency, read performance'],
            'description': 'Explain database normalization forms (1NF, 2NF, 3NF, BCNF) and why relational databases normalize schema. When and why do high-scale microservices deliberately denormalize data?',
            'answer': 'Normalization Forms: 1) 1NF (First Normal Form): Atomic values (no repeating groups or comma-separated lists in a column); each table has a primary key. 2) 2NF (Second Normal Form): Meets 1NF, and eliminates partial dependencies: all non-key columns must depend on the whole candidate key, not part of a composite primary key. 3) 3NF (Third Normal Form): Meets 2NF, and eliminates transitive dependencies: non-key columns must depend ONLY on the primary key, not on another non-key column (e.g. store zip_code, but don\'t store city/state if zip determines city/state). 4) BCNF (Boyce-Codd Normal Form): Stricter 3NF where every determinant must be a candidate key. Why Normalize: Eliminates data redundancy, minimizes storage, and prevents insert, update, and delete anomalies. Why Denormalize in Microservices: In high-scale read-heavy systems, multi-table joins across normalized tables cause excessive disk I/O and query latency. Services deliberately duplicate data (e.g., storing user_name and email inside the orders document/table) to satisfy queries in a single fast lookup, trading storage and update overhead for sub-millisecond read throughput.'
        },
        {
            'id': 'td24', 'questionType': 'THEORY', 'difficulty': 'MEDIUM', 'category': 'DESIGN',
            'title': 'SQL Window Functions: ROW_NUMBER(), RANK(), DENSE_RANK() and Partitioning',
            'tags': ['sql', 'window-functions', 'database', 'analytics'],
            'hints': ['PARTITION BY, ORDER BY, ROW_NUMBER vs RANK vs DENSE_RANK, Nth salary'],
            'description': 'How do SQL Window Functions work without collapsing rows like GROUP BY? Contrast ROW_NUMBER(), RANK(), and DENSE_RANK() with concrete tie-breaking examples.',
            'answer': 'Window Functions perform calculations across a set of table rows related to the current row, but unlike GROUP BY, they retain individual row identities without collapsing them into a single row. Syntax: FUNCTION() OVER (PARTITION BY department_id ORDER BY salary DESC). Contrast with Values [100, 90, 90, 80]: 1) ROW_NUMBER(): Assigns a unique, consecutive integer to each row regardless of ties: [1, 2, 3, 4]. 2) RANK(): Assigns the same rank to identical values, but skips subsequent rank numbers: [1, 2, 2, 4] (rank 3 is skipped because two rows tied for 2nd). 3) DENSE_RANK(): Assigns the same rank to identical values, but does NOT skip subsequent numbers: [1, 2, 2, 3]. Use Case: Finding the Nth highest salary per department: WITH Ranked AS (SELECT *, DENSE_RANK() OVER (PARTITION BY dept_id ORDER BY salary DESC) as rnk FROM employees) SELECT * FROM Ranked WHERE rnk = 2.'
        },
        {
            'id': 'td25', 'questionType': 'THEORY', 'difficulty': 'HARD', 'category': 'DESIGN',
            'title': 'Database Deadlock Detection, Wait-For Graphs and Application Retry',
            'tags': ['database', 'deadlock', 'concurrency', 'transactions'],
            'hints': ['circular wait, wait-for graph, victim selection, lock ordering, optimistic retry'],
            'description': 'How do database deadlocks occur between concurrent transactions? How does the database engine detect deadlocks using Wait-For Graphs, and what software design patterns prevent and handle deadlocks?',
            'answer': 'Deadlock Scenario: Transaction 1 holds exclusive lock on Row A and requests Row B. Concurrently, Transaction 2 holds exclusive lock on Row B and requests Row A. Neither transaction can proceed, causing circular wait. Detection (Wait-For Graph): The database engine maintains a directed graph where nodes represent active transactions and edges represent lock wait dependencies (T1 -> T2 means T1 is waiting for lock held by T2). Engine runs periodic cycle detection. When a cycle (T1 -> T2 -> T1) is detected, the engine picks a "victim" transaction (usually the one with lowest undo log cost / fewest mutations), aborts it, rolls it back, and throws a deadlock error (e.g. Postgres 40P01 DeadlockDetected, MySQL 1213 Deadlock found), allowing the survivor to proceed. Prevention & Handling: 1) Consistent Lock Ordering: Always update multiple rows/tables in the same deterministic order across all application code (e.g. order by id ASC before locking). 2) Keep Transactions Short: Never make HTTP/remote calls inside DB transactions. 3) Application Retry: Wrap transactional operations with retry templates (Spring @Retryable(retryFor = DeadlockLoserDataAccessException.class, maxAttempts = 3, backoff = @Backoff(delay = 100, multiplier = 2))).'
        },
        {
            'id': 'td26', 'questionType': 'THEORY', 'difficulty': 'EASY', 'category': 'DESIGN',
            'title': 'SQL Injection Defense and Prepared Statement Query Compilation',
            'tags': ['database', 'security', 'sql-injection', 'prepared-statements'],
            'hints': ['string concatenation vs placeholders, precompiled execution plan, parameters as literals'],
            'description': 'How does SQL Injection compromise databases, and why do Prepared Statements (Parameterized Queries) guarantee complete immunity against SQL injection attacks?',
            'answer': 'SQL Injection occurs when untrusted user input is directly concatenated into a dynamic SQL string (e.g. "SELECT * FROM users WHERE email = \'" + input + "\'"). If an attacker inputs \' OR \'1\'=\'1, the string alters the query syntax tree, bypassing authentication. Why Prepared Statements Prevent Injection: In a Prepared Statement (PreparedStatement ps = conn.prepareStatement("SELECT * FROM users WHERE email = ?")), the database compiles the SQL statement into an immutable execution plan BEFORE binding parameters. Placeholders (?) are treated strictly as literal data values by the database parser, never as executable SQL code. Even if input contains \' OR \'1\'=\'1; DROP TABLE users; --, the database engine treats the entire string as a literal email value searching for a user whose email equals that exact string, rendering injection structurally impossible.'
        },
        {
            'id': 'td27', 'questionType': 'THEORY', 'difficulty': 'HARD', 'category': 'DESIGN',
            'title': 'ACID Properties and Write-Ahead Logging (WAL) in Relational Databases',
            'tags': ['database', 'acid', 'wal', 'write-ahead-log', 'crash-recovery'],
            'hints': ['Atomicity, Consistency, Isolation, Durability, redo log, checkpointing, fsync'],
            'description': 'How do relational databases guarantee the Durability and Atomicity of transactions during power outages or system crashes? Explain the mechanics of Write-Ahead Logging (WAL) and checkpointing.',
            'answer': 'How Write-Ahead Logging (WAL / Redo Log) Works: Modifying database pages directly on random disk locations for every commit would be unacceptably slow due to random disk I/O. Instead, databases (PostgreSQL WAL, MySQL InnoDB Redo Log) enforce the Fundamental Rule of WAL: No database data page can be written to disk until the log record describing the change has been written and flushed to non-volatile disk sequentially (fsync). Commit Mechanics: When a transaction commits, the engine writes a COMMIT record to the WAL buffer and flushes the WAL log sequentially to disk. The transaction is now guaranteed Durable. Even though the actual table data pages in memory (buffer pool) are still "dirty" and unwritten to disk, the database can safely return success to the client. Crash Recovery (ARIES Protocol): 1) Analysis: Scans WAL from the last checkpoint to determine active transactions at crash time. 2) Redo: Replays all committed WAL changes to restore dirty pages to exact crash state. 3) Undo: Rolls back changes made by transactions that were uncommitted at crash time using Undo logs, preserving Atomicity.'
        },
        {
            'id': 'td28', 'questionType': 'THEORY', 'difficulty': 'HARD', 'category': 'DESIGN',
            'title': 'Database Sharding vs Partitioning and Shard Key Selection',
            'tags': ['database', 'sharding', 'partitioning', 'horizontal-scaling', 'distributed-systems'],
            'hints': ['horizontal partitioning vs sharding, shard key, re-sharding, hot spot, cross-shard joins'],
            'description': 'Compare Database Partitioning (table-level) with Database Sharding (instance-level). What architectural criteria dictate the choice of an effective Shard Key, and what are the trade-offs regarding cross-shard queries?',
            'answer': 'Partitioning (Single Database Instance): Splits a large table into smaller physical partitions on the same database server (e.g. range partitioning orders by created_at year). The application queries a single database instance; the database planner automatically performs Partition Pruning to scan only relevant partition files. Sharding (Multi-Instance Distributed Scaling): Horizontal partitioning across multiple completely independent database instances/servers. Used when dataset size or write throughput exceeds the physical limits of any single hardware server. Shard Key Selection Criteria: 1) High Cardinality & Even Distribution: Ensures uniform distribution of data across all shards without hot spots (e.g., hash of user_id). Avoid auto-incrementing timestamps as shard keys, which direct all current writes to a single shard. 2) Query Routing Affinity: The shard key should align with the most frequent query predicate (e.g. WHERE user_id = ?), allowing the routing layer to direct queries to a single shard. Sharding Trade-Offs: 1) Cross-Shard Joins: Joining data across shards requires distributed scatter-gather queries, which are slow and complex. 2) Cross-Shard Transactions: Requires distributed 2PC or Saga patterns. 3) Re-sharding Complexity: Adding new shards requires re-hashing data (mitigated by Consistent Hashing).'
        }
    ],
    'JAVA': [
        {
            'id': 'tj102', 'questionType': 'THEORY', 'difficulty': 'HARD', 'category': 'CODING',
            'title': 'Java 21 Scoped Values vs ThreadLocal Architecture',
            'tags': ['java21', 'scoped-values', 'threadlocal', 'concurrency'],
            'hints': ['ScopedValue.where, immutability, bounded lifetime, memory overhead in virtual threads'],
            'description': 'Compare Java 21 Scoped Values (JEP 446) with ThreadLocal. Why is ThreadLocal problematic when using millions of Virtual Threads, and how do Scoped Values provide safe, efficient contextual data sharing?',
            'answer': 'ThreadLocal Limitations in High-Concurrency / Virtual Threads: 1) Unbounded Mutability: Any code can call ThreadLocal.set() at any time, making data flow unpredictable and hard to reason about. 2) Memory Leaks: ThreadLocal entries remain in the Thread\'s threadLocals map until explicitly remove() is called or the thread terminates. In pooled platform threads, forgetting remove() leaks tenant data to subsequent tasks. 3) Memory Overhead with Virtual Threads: Millions of virtual threads each copying mutable ThreadLocal maps consumes massive heap memory. Scoped Values (ScopedValue<T>): 1) Immutability: Once bound with ScopedValue.where(KEY, value).run(() -> ...), the value cannot be mutated within that scope. 2) Bounded Lifetime: The binding is only valid during the execution of the bounded lambda/method; when the method returns, the binding automatically evaporates without requiring manual cleanup. 3) Child Thread Inheritance: Child threads spawned via StructuredTaskScope inherit parent scoped values efficiently by sharing a tree pointer without copying data structures.'
        },
        {
            'id': 'tj103', 'questionType': 'THEORY', 'difficulty': 'HARD', 'category': 'CODING',
            'title': 'Java 21 Structured Concurrency and StructuredTaskScope',
            'tags': ['java21', 'structured-concurrency', 'virtual-threads', 'concurrency'],
            'hints': ['StructuredTaskScope, ShutdownOnFailure, ShutdownOnSuccess, thread leaks'],
            'description': 'How does Structured Concurrency (StructuredTaskScope in Java 21) simplify multithreaded programming? How does it treat concurrent subtasks as a single unit of work and eliminate thread leaks?',
            'answer': 'Unstructured Concurrency Problems: In ExecutorService.submit(), subtasks execute independently. If Task A fails with an exception, Task B continues running in the background unaware (thread leak, wasting resources). If the calling thread is cancelled, child threads are not automatically cancelled. Structured Concurrency (StructuredTaskScope): Enforces that concurrent subtasks split from a parent task must join back to the parent before the scope exits, treating concurrent operations as a single syntactic block: try (var scope = new StructuredTaskScope.ShutdownOnFailure()) { Subtask<User> user = scope.fork(() -> fetchUser()); Subtask<Order> order = scope.fork(() -> fetchOrder()); scope.join(); // Wait for all subtasks scope.throwIfFailed(); // Propagate exception if any subtask failed return new Dashboard(user.get(), order.get()); } Short-Circuiting: ShutdownOnFailure cancels remaining subtasks if one fails; ShutdownOnSuccess returns the first successful subtask (e.g. fastest mirror) and cancels the rest, eliminating orphan threads and providing clean stack traces.'
        },
        {
            'id': 'tj104', 'questionType': 'THEORY', 'difficulty': 'EASY', 'category': 'CODING',
            'title': 'Java 21 Sequenced Collections Hierarchy',
            'tags': ['java21', 'collections', 'sequenced-collections'],
            'hints': ['SequencedCollection, SequencedSet, SequencedMap, getFirst, getLast, reversed'],
            'description': 'What problem in the Java Collections framework did Java 21 solve with Sequenced Collections? Explain the new interfaces and their standard methods for accessing first and last elements.',
            'answer': 'Historical Problem: Java Collections had no common interface for collections with defined encounter order. Accessing the first and last elements differed arbitrarily: List used get(0) and get(size() - 1); Deque used getFirst() and getLast(); LinkedHashSet had no direct way to get the last element without iterating through the entire set; TreeSet used first() and last(). Java 21 Solution: Introduces a unified Sequenced Collections hierarchy: 1) SequencedCollection<E>: Extends Collection<E>, adds addFirst(E), addLast(E), getFirst(), getLast(), removeFirst(), removeLast(), and reversed() (returns a reversed view). 2) SequencedSet<E>: Extends Set<E> and SequencedCollection<E> (implemented by LinkedHashSet and TreeSet). 3) SequencedMap<K, V>: Extends Map<K, V>, adds firstEntry(), lastEntry(), pollFirstEntry(), pollLastEntry(), putFirst(), putLast(), and sequencedKeySet(). Provides consistent, O(1) first/last access across all ordered collections.'
        },
        {
            'id': 'tj105', 'questionType': 'THEORY', 'difficulty': 'HARD', 'category': 'CODING',
            'title': 'JVM ClassLoader Hierarchy and Delegation Architecture',
            'tags': ['java', 'jvm', 'classloader', 'delegation'],
            'hints': ['Bootstrap, Platform, Application, Parent-First delegation, NoClassDefFoundError'],
            'description': 'Walk through the JVM ClassLoader hierarchy. How does the Parent-First Delegation model maintain Java platform security and type safety, and when is this delegation model broken?',
            'answer': 'ClassLoader Hierarchy: 1) Bootstrap ClassLoader: Root C++ native loader; loads core Java runtime classes (java.lang.*, java.util.*) from java.base module. Has no parent (represented as null in Java). 2) Platform (formerly Extension) ClassLoader: Loads platform and standard extensions. Child of Bootstrap. 3) Application (System) ClassLoader: Loads application classpath dependencies (-classpath, -jar). Child of Platform loader. 4) Custom ClassLoaders: User-defined loaders extending java.lang.ClassLoader. Parent-First Delegation Model: When a ClassLoader is requested to load a class: 1) Checks its cache (already loaded?). 2) If not loaded, delegates the request upward to its parent ClassLoader. 3) Only if the parent and all ancestors fail (throw ClassNotFoundException) does the child ClassLoader attempt findClass() itself. Why Security Critical: Prevents malicious code from overriding core Java classes like java.lang.String or java.lang.SecurityManager. Breaking Parent-First: Application servers (Tomcat) and OSGi break parent-first delegation using "Child-First" to allow different web apps deployed in the same container to use conflicting versions of third-party libraries (e.g. Jackson or Spring).'
        },
        {
            'id': 'tj106', 'questionType': 'THEORY', 'difficulty': 'HARD', 'category': 'CODING',
            'title': 'Low-Latency Garbage Collection: ZGC vs G1GC Internals',
            'tags': ['java', 'jvm', 'garbage-collection', 'zgc', 'g1gc'],
            'hints': ['sub-millisecond pause, colored pointers, load barriers, concurrent compaction'],
            'description': 'Compare ZGC (Z Garbage Collector) and G1GC in modern Java. How does ZGC achieve consistent sub-millisecond stop-the-world pause times regardless of heap size?',
            'answer': 'G1GC (Garbage-First): Default GC in Java 9+. Divides heap into 2,000+ equal-sized memory regions. Tracks region liveness and evacuates regions with the most garbage ("garbage-first"). Stop-The-World (STW) pauses occur during Remark and Evacuation phases. While pause time is tunable (-XX:MaxGCPauseMillis=200), pause times scale with heap size and can range from 10ms to several hundred milliseconds on large heaps (16GB-64GB). ZGC (Z Garbage Collector): Scalable low-latency GC (-XX:+UseZGC). Achieves sub-millisecond max pause times (typically < 0.25ms) even on multi-terabyte heaps. Key Technologies: 1) Concurrent Phases: Performs all heavy GC work — marking, reference processing, and relocation/compaction — concurrently with executing application threads. Only tiny thread-local handshakes take STW time. 2) Colored Pointers: Stores 4 metadata bits directly in reference pointers (Marked0, Marked1, Remapped). 3) Load Barriers: When an application thread reads an object reference from heap, the load barrier intercepts the read: if the pointer points to an object being evacuated, it updates the reference on the fly ("self-healing"), allowing application threads to read objects safely while GC compacts memory concurrently.'
        },
        {
            'id': 'tj107', 'questionType': 'THEORY', 'difficulty': 'HARD', 'category': 'CODING',
            'title': 'ForkJoinPool Architecture and Work-Stealing Algorithm',
            'tags': ['java', 'concurrency', 'fork-join', 'work-stealing', 'streams'],
            'hints': ['ForkJoinPool, RecursiveTask, work-stealing, double-ended queues (deques)'],
            'description': 'How does ForkJoinPool work internally? Explain the Work-Stealing algorithm, how double-ended task queues (deques) prevent thread contention, and how it powers Java Parallel Streams.',
            'answer': 'ForkJoinPool (introduced in Java 7) is an ExecutorService designed for recursive divide-and-conquer parallelism (ForkJoinTask / RecursiveTask / RecursiveAction). Work-Stealing Architecture: 1) Dedicated Deques: Every worker thread in the pool has its own double-ended queue (deque) of tasks, unlike standard ThreadPoolExecutor which shares a single synchronized blocking queue. 2) LIFO Execution: Worker threads push new subtasks (created via fork()) onto the HEAD of their own deque and pop from the HEAD (LIFO order). This keeps the most recently divided, hottest cache data with the owner thread. 3) Work-Stealing (FIFO from TAIL): When a worker thread runs out of tasks, instead of sleeping, it randomly chooses another worker thread deque and "steals" a task from the TAIL (FIFO order). Benefit of Head vs Tail: Owner thread operates on HEAD; thief threads operate on TAIL. This minimizes lock contention between owner and thieves to near zero. Parallel Streams Connection: By default, all Java parallel streams (list.parallelStream()) submit tasks to the shared ForkJoinPool.commonPool(), sized to Runtime.getRuntime().availableProcessors() - 1.'
        },
        {
            'id': 'tj108', 'questionType': 'THEORY', 'difficulty': 'HARD', 'category': 'CODING',
            'title': 'Java Memory Model Happens-Before Guarantees',
            'tags': ['java', 'jmm', 'happens-before', 'concurrency', 'memory-model'],
            'hints': ['reordering, volatile rule, monitor lock rule, thread start/join rule, transitive'],
            'description': 'What is the Java Memory Model (JMM)? Explain the "Happens-Before" relationship and enumerate the core happens-before rules that guarantee memory visibility and prevent instruction reordering.',
            'answer': 'The Java Memory Model (JMM, JSR-133) defines the rules and semantics for how and when changes made to shared variables by one thread become visible to other threads across CPU caches and registers. Happens-Before Guarantee: If action A happens-before action B (A -> B), the memory modifications performed by A are guaranteed to be visible to B, and the compiler/hardware is forbidden from reordering B before A. Core Happens-Before Rules: 1) Program Order Rule: Within a single thread, each action happens-before any subsequent action in program order. 2) Monitor Lock Rule: An unlock on a monitor (exiting synchronized block) happens-before every subsequent lock on that same monitor. 3) Volatile Variable Rule: A write to a volatile field happens-before every subsequent read of that volatile field. 4) Thread Start Rule: A call to Thread.start() happens-before any action in the started thread. 5) Thread Termination Rule: Any action in a thread happens-before any other thread successfully detects that thread has terminated (via Thread.join() or Thread.isAlive() == false). 6) Transitivity: If A -> B and B -> C, then A -> C.'
        },
        {
            'id': 'tj109', 'questionType': 'THEORY', 'difficulty': 'MEDIUM', 'category': 'CODING',
            'title': 'Singleton Pattern: Double-Checked Locking with Volatile and Enum Singleton',
            'tags': ['design-patterns', 'singleton', 'concurrency', 'volatile'],
            'hints': ['double-checked locking, private volatile static, instruction reordering, enum singleton'],
            'description': 'Why is the volatile keyword mandatory in the Double-Checked Locking Singleton pattern? Why does Joshua Bloch recommend Enum Singleton as the safest singleton implementation in Java?',
            'answer': 'Double-Checked Locking Breakdown without Volatile: In public static Singleton getInstance() { if (instance == null) { synchronized(Singleton.class) { if (instance == null) { instance = new Singleton(); } } } return instance; } The statement instance = new Singleton() is NOT atomic; it comprises 3 steps: 1) Allocate memory space. 2) Initialize object constructor. 3) Assign memory reference to instance variable. Without volatile, the JVM and CPU may reorder steps 2 and 3: assigning memory address (step 3) BEFORE constructor initialization completes (step 2). A concurrent thread entering the first check (instance == null) sees non-null and returns an uninitialized, broken object! Adding private static volatile Singleton instance prevents instruction reordering and establishes a happens-before memory barrier. Why Enum Singleton is Best: public enum Singleton { INSTANCE; } 1) Thread-safe by JVM spec during class loading. 2) Immune to reflection attacks (Constructor.newInstance() throws IllegalArgumentException for enums). 3) Free serialization: JVM guarantees serialization handles instance identity without readResolve().'
        },
        {
            'id': 'tj110', 'questionType': 'THEORY', 'difficulty': 'MEDIUM', 'category': 'CODING',
            'title': 'Factory Method vs Abstract Factory Design Pattern',
            'tags': ['design-patterns', 'factory-method', 'abstract-factory', 'creational'],
            'hints': ['inheritance vs composition, single product vs family of products, coupling'],
            'description': 'Compare the Factory Method and Abstract Factory design patterns. When would you use one over the other in enterprise Java application architectures?',
            'answer': 'Factory Method Pattern (Creational via Inheritance): Defines an interface or abstract method for creating a SINGLE product object, but lets subclasses decide which concrete class to instantiate: abstract class NotificationCreator { abstract Notification createNotification(); } The client code calls the creator method, remaining decoupled from concrete product classes (EmailNotification, SmsNotification). Abstract Factory Pattern (Creational via Object Composition): Provides an interface for creating FAMILIES of related or dependent objects without specifying their concrete classes: interface GUIFactory { Button createButton(); Checkbox createCheckbox(); } Concrete implementations (MacFactory, WindowsFactory) instantiate matching product families (MacButton + MacCheckbox or WindowsButton + WindowsCheckbox) that are designed to work together harmoniously. Key Distinction: Factory Method creates a single product type via inheritance (one method to override); Abstract Factory uses composition to create an entire product suite across multiple related factory methods.'
        },
        {
            'id': 'tj111', 'questionType': 'THEORY', 'difficulty': 'HARD', 'category': 'CODING',
            'title': 'Java StampedLock: Optimistic Read Locks vs ReentrantReadWriteLock',
            'tags': ['concurrency', 'stampedlock', 'readwritelock', 'optimistic-reading'],
            'hints': ['optimistic read, stamp, validate(stamp), write lock, reader starvation'],
            'description': 'How does StampedLock (introduced in Java 8) improve performance over ReentrantReadWriteLock? Explain how optimistic reading works without acquiring a true lock, and what validation steps are required.',
            'answer': 'Problem with ReentrantReadWriteLock: Even for read locks, acquiring a lock updates shared atomic state (reader counts), causing memory bus contention across CPU cores in read-heavy systems. Furthermore, a flood of readers can completely starve writers from ever acquiring the write lock. StampedLock Solution (java.util.concurrent.locks.StampedLock): Returns a 64-bit non-zero "stamp" representing lock state. Modes: 1) Write Lock: Exclusive lock, similar to standard write lock. 2) Pessimistic Read Lock: Shared lock, blocks writers. 3) Optimistic Read (Lock-Free): long stamp = lock.tryOptimisticRead(); Does NOT acquire a lock at all and does not increment any atomic reader counter. Reads field values into local variables. Then calls if (!lock.validate(stamp)) { stamp = lock.readLock(); try { ... read again ... } finally { lock.unlockRead(stamp); } }. If no writer acquired a write lock between tryOptimisticRead and validate, the read is valid and zero locking overhead was incurred! If a writer mutated state in between, validate() returns false and the code cleanly falls back to acquiring a pessimistic read lock.'
        },
        {
            'id': 'tj112', 'questionType': 'THEORY', 'difficulty': 'HARD', 'category': 'CODING',
            'title': 'Java WeakReference, SoftReference, PhantomReference and ReferenceQueue',
            'tags': ['java', 'jvm', 'memory-management', 'references', 'gc'],
            'hints': ['Strong, Soft (memory pressure), Weak (next GC), Phantom (post-mortem), ReferenceQueue'],
            'description': 'Explain the four reference types in Java (Strong, Soft, Weak, Phantom). How do garbage collectors treat each type, and how does ReferenceQueue enable clean resource disposal without relying on deprecated Object.finalize()?',
            'answer': 'Reference Hierarchy: 1) Strong Reference: Object obj = new Object(); Standard reference. Object is never reclaimed by GC as long as strongly reachable. 2) Soft Reference (SoftReference<T>): Cleared only when JVM runs low on memory (prior to OutOfMemoryError). Ideal for memory-sensitive caches (e.g. image thumbnails) that can be cleared if RAM is exhausted. 3) Weak Reference (WeakReference<T>): Reclaimed during the very next garbage collection cycle once no strong references exist. Ideal for canonicalizing mappings and metadata caches (e.g., java.util.WeakHashMap where keys are collected when no longer in use elsewhere). 4) Phantom Reference (PhantomReference<T>): get() ALWAYS returns null. Used exclusively with a ReferenceQueue. When an object becomes phantom reachable (finalized and about to be freed from memory), the JVM enqueues the PhantomReference into the associated ReferenceQueue. Why Cleaner/ReferenceQueue Replaced finalize(): Object.finalize() was deprecated in Java 9 and marked for removal due to unpredictable execution timing, resurrection risks, and performance overhead. java.lang.ref.Cleaner uses PhantomReference and ReferenceQueue to guarantee deterministic, off-heap native resource cleanup (DirectByteBuffer, native sockets, OS file handles) after objects become unreachable.'
        }
    ]
}

print(f"Total Spring questions: {len(QUESTIONS['SPRING'])}")
print(f"Total Microservices questions: {len(QUESTIONS['MICROSERVICES'])}")
print(f"Total Kafka questions: {len(QUESTIONS['KAFKA'])}")
print(f"Total Design/SQL questions: {len(QUESTIONS['DESIGN'])}")
print(f"Total Java questions: {len(QUESTIONS['JAVA'])}")
total = sum(len(v) for v in QUESTIONS.values())
print(f"Grand Total curated questions: {total}")

def validate_questions():
    """Automated schema and bounds validation against Question TypeScript interface."""
    allowed_types = {'CODING', 'THEORY'}
    allowed_diffs = {'EASY', 'MEDIUM', 'HARD'}
    allowed_cats = {'CODING', 'DESIGN', 'JAVA_BACKEND', 'BEHAVIORAL'}
    
    seen_ids = set()
    errors = []
    
    for group, qlist in QUESTIONS.items():
        for q in qlist:
            qid = q.get('id')
            if not qid:
                errors.append(f"Missing id in {q}")
            elif qid in seen_ids:
                errors.append(f"Duplicate id {qid}")
            seen_ids.add(qid)
            
            title = q.get('title', '')
            if not title or len(title) < 5 or len(title) > 300:
                errors.append(f"Invalid title length ({len(title)}) for {qid}")
                
            desc = q.get('description', '')
            if not desc or len(desc) < 20:
                errors.append(f"Description too short for {qid}")
                
            ans = q.get('answer', '')
            if not ans or len(ans) < 30:
                errors.append(f"Answer too short for {qid}")
                
            qtype = q.get('questionType')
            if qtype not in allowed_types:
                errors.append(f"Invalid questionType {qtype} for {qid}")
                
            diff = q.get('difficulty')
            if diff not in allowed_diffs:
                errors.append(f"Invalid difficulty {diff} for {qid}")
                
            cat = q.get('category')
            if cat not in allowed_cats:
                errors.append(f"Invalid category {cat} for {qid}")
                
            tags = q.get('tags', [])
            if not isinstance(tags, list) or len(tags) == 0:
                errors.append(f"Missing tags list for {qid}")
            elif len(','.join(tags)) > 500:
                errors.append(f"Tags string exceeds 500 chars for {qid}")
                
            hints = q.get('hints', [])
            if not isinstance(hints, list) or len(hints) == 0:
                errors.append(f"Missing hints list for {qid}")

    if errors:
        raise ValueError(f"Schema validation failed with {len(errors)} errors:\n" + "\n".join(errors))
    print(f"Schema validation passed: all {len(seen_ids)} questions strictly conform to TypeScript Question interface.")

validate_questions()

