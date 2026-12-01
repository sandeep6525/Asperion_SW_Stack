with open('app/api/communications.py', 'r', encoding='utf-8') as f:
    text = f.read()

import re
# Print endpoints definitions and schemas
lines = text.split('\n')
for i, l in enumerate(lines):
    if '@router.' in l:
        print('\n'.join(lines[max(0, i-1):min(len(lines), i+15)]))
        print('-'*50)
