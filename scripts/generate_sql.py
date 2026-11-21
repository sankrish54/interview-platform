import json
import sys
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

sql_statements = []
for group_name, q_list in QUESTIONS.items():
    cat = CATEGORY_MAP[group_name]
    source_file = FILE_MAP[group_name]
    for q in q_list:
        title = escape_sql(q['title'].strip())
        tags_str = escape_sql(','.join(q['tags']) if isinstance(q['tags'], list) else str(q['tags']))
        hints_str = escape_sql('; '.join(q['hints']) if isinstance(q['hints'], list) else str(q['hints']))
        desc = escape_sql(q['description'] + "\n\n**Model Answer (Evaluation Criteria):**\n" + q['answer'])
        qtype = escape_sql(q['questionType'])
        diff = escape_sql(q['difficulty'])
        
        sql = f"""
INSERT INTO custom_questions (title, description, question_type, difficulty, category, tags, hints, source_file)
SELECT '{title}', '{desc}', '{qtype}', '{diff}', '{cat}', '{tags_str}', '{hints_str}', '{source_file}'
WHERE NOT EXISTS (
    SELECT 1 FROM custom_questions WHERE LOWER(TRIM(title)) = LOWER(TRIM('{title}'))
);"""
        sql_statements.append(sql)

with open('/Users/santhoshkrishnareddygudimetla/.gemini/antigravity/scratch/mock-interview-platform/scripts/seed_questions.sql', 'w') as f:
    f.write('\n'.join(sql_statements))

print(f"Generated {len(sql_statements)} SQL insert statements.")
