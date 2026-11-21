import json
import re
import sys
from generate_curated_questions import QUESTIONS

SESSION_FILE = '/Users/santhoshkrishnareddygudimetla/.gemini/antigravity/scratch/mock-interview-platform/mock-interview-frontend/src/app/features/interview/interview-session.component.ts'

with open(SESSION_FILE, 'r', encoding='utf-8') as f:
    session_code = f.read()

def to_ts_entry(q):
    tags_json = json.dumps(q['tags'])
    hints_json = json.dumps(q['hints'])
    desc_escaped = q['description'].replace('\\', '\\\\').replace('`', '\\`').replace('${', '\\${')
    ans_escaped = q['answer'].replace('\\', '\\\\').replace('`', '\\`').replace('${', '\\${')
    title_escaped = q['title'].replace("'", "\\'")
    
    return f"""  {{
    id: '{q['id']}', questionType: '{q['questionType']}', difficulty: '{q['difficulty']}', category: '{q['category']}',
    title: '{title_escaped}',
    tags: {tags_json},
    hints: {hints_json},
    description: `{desc_escaped}`,
    answer: `{ans_escaped}`
  }}"""

# 1. Prepare strings for each group
java_ts = ',\n' + ',\n'.join(to_ts_entry(q) for q in QUESTIONS['JAVA'])
spring_ts = ',\n' + ',\n'.join(to_ts_entry(q) for q in QUESTIONS['SPRING'])
design_ts = ',\n' + ',\n'.join(to_ts_entry(q) for q in QUESTIONS['DESIGN'])
ms_ts = ',\n' + ',\n'.join(to_ts_entry(q) for q in QUESTIONS['MICROSERVICES'])
kafka_ts = ',\n' + ',\n'.join(to_ts_entry(q) for q in QUESTIONS['KAFKA'])

# 2. Sequential replacements
# Java ends before const THEORY_SPRING
session_code, count = re.subn(
    r'(\n\s*\}\n)(\];\s*const THEORY_SPRING: Question\[\] = \[)',
    lambda m: m.group(1) + java_ts + '\n' + m.group(2),
    session_code, count=1
)
assert count == 1, "Failed to insert into THEORY_JAVA"

# Spring ends before const THEORY_DESIGN
session_code, count = re.subn(
    r'(\n\s*\}\n)(\];\s*const THEORY_DESIGN: Question\[\] = \[)',
    lambda m: m.group(1) + spring_ts + '\n' + m.group(2),
    session_code, count=1
)
assert count == 1, "Failed to insert into THEORY_SPRING"

# Design ends before const THEORY_BEHAVIORAL
session_code, count = re.subn(
    r'(\n\s*\}\n)(\];\s*const THEORY_BEHAVIORAL: Question\[\] = \[)',
    lambda m: m.group(1) + design_ts + '\n' + m.group(2),
    session_code, count=1
)
assert count == 1, "Failed to insert into THEORY_DESIGN"

# Microservices ends before const THEORY_KAFKA
session_code, count = re.subn(
    r'(\n\s*\}\n)(\];\s*const THEORY_KAFKA: Question\[\] = \[)',
    lambda m: m.group(1) + ms_ts + '\n' + m.group(2),
    session_code, count=1
)
assert count == 1, "Failed to insert into THEORY_MICROSERVICES"

# Kafka ends before function buildSessionPlan
session_code, count = re.subn(
    r'(\n\s*\}\n)(\];\s*function buildSessionPlan\()',
    lambda m: m.group(1) + kafka_ts + '\n' + m.group(2),
    session_code, count=1
)
assert count == 1, "Failed to insert into THEORY_KAFKA"

with open(SESSION_FILE, 'w', encoding='utf-8') as f:
    f.write(session_code)

print("Successfully injected all 77 curated questions into interview-session.component.ts!")
