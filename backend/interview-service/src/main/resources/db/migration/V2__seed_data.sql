-- ============================================================
--  V2__seed_data.sql
--  Mock Interview Platform — Seed data (questions bank)
-- ============================================================

INSERT INTO questions (title, description, difficulty, category, tags, test_cases, starter_code) VALUES
(
  'Two Sum',
  E'Given an array of integers `nums` and an integer `target`, return indices of the two numbers such that they add up to target.\n\nYou may assume that each input would have exactly one solution, and you may not use the same element twice.\n\nExample:\nInput: nums = [2,7,11,15], target = 9\nOutput: [0,1]',
  'EASY', 'CODING',
  ARRAY['arrays', 'hash-map', 'java'],
  '[{"input": "[2,7,11,15]\n9", "expected_output": "[0,1]", "is_hidden": false}, {"input": "[3,2,4]\n6", "expected_output": "[1,2]", "is_hidden": true}]'::jsonb,
  'class Solution {\n    public int[] twoSum(int[] nums, int target) {\n        // Your solution here\n        return new int[]{};\n    }\n}'
),
(
  'LRU Cache',
  E'Design a data structure that follows the constraints of a Least Recently Used (LRU) cache.\n\nImplement the LRUCache class:\n- LRUCache(int capacity) — Initialize with positive size capacity\n- int get(int key) — Return value if exists, else -1\n- void put(int key, int value) — Update or insert. Evict LRU if over capacity.\n\nBoth get and put must run in O(1) average time complexity.',
  'MEDIUM', 'CODING',
  ARRAY['linked-list', 'hash-map', 'design', 'java'],
  '[{"input": "LRUCache(2)\nput(1,1)\nput(2,2)\nget(1)\nput(3,3)\nget(2)", "expected_output": "1\n-1", "is_hidden": false}]'::jsonb,
  'import java.util.*;\n\nclass LRUCache {\n    int capacity;\n\n    public LRUCache(int capacity) {\n        this.capacity = capacity;\n    }\n\n    public int get(int key) {\n        return -1;\n    }\n\n    public void put(int key, int value) {\n\n    }\n}'
),
(
  'Design a URL Shortener',
  E'Design a system like bit.ly at scale:\n- 100M new URLs/day\n- 10B reads/day (read-heavy, 100:1 read/write ratio)\n\nDiscuss:\n1. Requirements clarification\n2. Data model & database choice (SQL vs NoSQL)\n3. URL hashing strategy (MD5 vs Base62)\n4. Caching layer (Redis, eviction policy)\n5. Redirection service (301 vs 302)\n6. Analytics and rate limiting\n7. Scaling strategies',
  'MEDIUM', 'DESIGN',
  ARRAY['system-design', 'caching', 'databases', 'distributed-systems'],
  NULL, NULL
),
(
  'Design Kafka-like Message Queue',
  E'Design a distributed message queue system similar to Apache Kafka.\n\nRequirements:\n- 1M messages/sec throughput\n- Messages must be persisted durably\n- Support multiple consumer groups\n- At-least-once delivery guarantee\n\nDiscuss:\n1. Topics, partitions, and offsets\n2. Producer acknowledgments (acks=all)\n3. Consumer group coordination\n4. Log compaction and retention\n5. Replication and leader election\n6. Exactly-once semantics (if time permits)',
  'HARD', 'DESIGN',
  ARRAY['kafka', 'distributed-systems', 'message-queue', 'system-design'],
  NULL, NULL
),
(
  'Rate Limiter (Token Bucket)',
  E'Implement a Spring Boot API rate limiter using the Token Bucket algorithm backed by Redis.\n\nRequirements:\n- 100 requests per minute per user\n- Return HTTP 429 when limit exceeded with Retry-After header\n- Must be a Spring `OncePerRequestFilter`\n- Thread-safe and distributed (multiple instances)\n\nBonus: Implement using Redis Lua script for atomic check-and-decrement.',
  'HARD', 'CODING',
  ARRAY['spring-boot', 'redis', 'rate-limiting', 'java', 'algorithms'],
  '[{"input": "userId=user1, send 101 requests within 60s", "expected_output": "First 100: HTTP 200, Request 101: HTTP 429", "is_hidden": false}]'::jsonb,
  'import org.springframework.stereotype.Component;\nimport org.springframework.web.filter.OncePerRequestFilter;\nimport jakarta.servlet.http.*;\nimport jakarta.servlet.*;\nimport java.io.IOException;\n\n@Component\npublic class RateLimitFilter extends OncePerRequestFilter {\n\n    @Override\n    protected void doFilterInternal(\n        HttpServletRequest request,\n        HttpServletResponse response,\n        FilterChain filterChain\n    ) throws ServletException, IOException {\n        // TODO: implement token bucket rate limiting\n        filterChain.doFilter(request, response);\n    }\n}'
)
ON CONFLICT DO NOTHING;
