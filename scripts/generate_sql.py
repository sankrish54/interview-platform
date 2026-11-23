import json
import sys
import os
from generate_curated_questions import QUESTIONS

CATEGORY_MAP = {
    'SPRING': 'SPRING',
    'MICROSERVICES': 'MICROSERVICES',
    'KAFKA': 'KAFKA',
    'DESIGN': 'DESIGN',
    'JAVA': 'JAVA'
}

FILE_MAP = {
    'SPRING': 'Step-6-to-16-Spring-Ecosystem.pdf',
    'MICROSERVICES': 'Step-18-to-22-Microservices-DevOps.pdf',
    'KAFKA': 'Step-17-Kafka-Optional.pdf',
    'DESIGN': 'Step-15-SQL.pdf',
    'JAVA': 'Step-1-to-5-Core-Java-Advanced.pdf'
}

def escape_sql(s):
    return s.replace("'", "''")

sql_statements = [
    "-- Migration & Seed script for custom_questions with clean answer column separation",
    "ALTER TABLE custom_questions ADD COLUMN IF NOT EXISTS answer TEXT;"
]

# First, for existing rows where description contains the concatenated model answer, update them!
for group_name, q_list in QUESTIONS.items():
    cat = CATEGORY_MAP[group_name]
    source_file = FILE_MAP[group_name]
    for q in q_list:
        raw_title = q['title'].strip()[:300]
        title = escape_sql(raw_title)
        tags_str = escape_sql((','.join(q['tags']) if isinstance(q['tags'], list) else str(q['tags']))[:500])
        hints_str = escape_sql('; '.join(q['hints']) if isinstance(q['hints'], list) else str(q['hints']))
        pure_desc = escape_sql(q['description'].strip())
        pure_ans = escape_sql(q['answer'].strip())
        qtype = escape_sql(q['questionType'])
        diff = escape_sql(q['difficulty'])
        
        # 1. Update existing records if already in DB
        update_sql = f"""
UPDATE custom_questions
SET description = '{pure_desc}', answer = '{pure_ans}'
WHERE REGEXP_REPLACE(LOWER(title), '[^a-z0-9]', '', 'g') = REGEXP_REPLACE(LOWER('{title}'), '[^a-z0-9]', '', 'g');"""
        sql_statements.append(update_sql)
        
        # 2. Insert if not present
        insert_sql = f"""
INSERT INTO custom_questions (title, description, question_type, difficulty, category, tags, hints, answer, source_file)
SELECT '{title}', '{pure_desc}', '{qtype}', '{diff}', '{cat}', '{tags_str}', '{hints_str}', '{pure_ans}', '{source_file}'
WHERE NOT EXISTS (
    SELECT 1 FROM custom_questions WHERE REGEXP_REPLACE(LOWER(title), '[^a-z0-9]', '', 'g') = REGEXP_REPLACE(LOWER('{title}'), '[^a-z0-9]', '', 'g')
);"""
        sql_statements.append(insert_sql)

output_file = os.path.join(os.path.dirname(__file__), 'seed_questions.sql')
with open(output_file, 'w', encoding='utf-8') as f:
    f.write('\n'.join(sql_statements))

print(f"Generated clean SQL update & insert script with {len(sql_statements)} statements at {output_file}.")
