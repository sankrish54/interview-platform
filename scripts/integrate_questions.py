import json
import re
import sys
import os
from generate_curated_questions import QUESTIONS

BANK_FILE = os.path.join(
    os.path.dirname(__file__),
    '../mock-interview-frontend/src/app/features/interview/question-bank.data.ts'
)

if not os.path.exists(BANK_FILE):
    print(f"Error: {BANK_FILE} does not exist.")
    sys.exit(1)

with open(BANK_FILE, 'r', encoding='utf-8') as f:
    bank_code = f.read()

# Check idempotency: check if any ID from QUESTIONS is already present
all_new_ids = [q['id'] for group in QUESTIONS.values() for q in group]
existing_ids = set(re.findall(r"id:\s*'([^']+)'", bank_code))

already_present = [qid for qid in all_new_ids if qid in existing_ids]
if len(already_present) == len(all_new_ids):
    print(f"All {len(all_new_ids)} curated questions are already integrated in {os.path.basename(BANK_FILE)}. Skipping injection (Idempotent).")
    sys.exit(0)
elif len(already_present) > 0:
    print(f"Warning: {len(already_present)} questions already exist. Skipping to avoid partial duplicates.")
    sys.exit(0)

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

# Prepare strings for each group
java_ts = ',\n' + ',\n'.join(to_ts_entry(q) for q in QUESTIONS['JAVA'])
spring_ts = ',\n' + ',\n'.join(to_ts_entry(q) for q in QUESTIONS['SPRING'])
design_ts = ',\n' + ',\n'.join(to_ts_entry(q) for q in QUESTIONS['DESIGN'])
ms_ts = ',\n' + ',\n'.join(to_ts_entry(q) for q in QUESTIONS['MICROSERVICES'])
kafka_ts = ',\n' + ',\n'.join(to_ts_entry(q) for q in QUESTIONS['KAFKA'])

# Sequential replacements
bank_code, count = re.subn(
    r'(\n\s*\}\n)(\];\s*export const THEORY_SPRING: Question\[\] = \[)',
    lambda m: m.group(1) + java_ts + '\n' + m.group(2),
    bank_code, count=1
)
assert count == 1, "Failed to insert into THEORY_JAVA"

bank_code, count = re.subn(
    r'(\n\s*\}\n)(\];\s*export const THEORY_DESIGN: Question\[\] = \[)',
    lambda m: m.group(1) + spring_ts + '\n' + m.group(2),
    bank_code, count=1
)
assert count == 1, "Failed to insert into THEORY_SPRING"

bank_code, count = re.subn(
    r'(\n\s*\}\n)(\];\s*export const THEORY_BEHAVIORAL: Question\[\] = \[)',
    lambda m: m.group(1) + design_ts + '\n' + m.group(2),
    bank_code, count=1
)
assert count == 1, "Failed to insert into THEORY_DESIGN"

bank_code, count = re.subn(
    r'(\n\s*\}\n)(\];\s*export const THEORY_KAFKA: Question\[\] = \[)',
    lambda m: m.group(1) + ms_ts + '\n' + m.group(2),
    bank_code, count=1
)
assert count == 1, "Failed to insert into THEORY_MICROSERVICES"

bank_code, count = re.subn(
    r'(\n\s*\}\n)(\];\s*export function buildSessionPlan\()',
    lambda m: m.group(1) + kafka_ts + '\n' + m.group(2),
    bank_code, count=1
)
assert count == 1, "Failed to insert into THEORY_KAFKA"

with open(BANK_FILE, 'w', encoding='utf-8') as f:
    f.write(bank_code)

print("Successfully injected all curated questions into question-bank.data.ts!")
