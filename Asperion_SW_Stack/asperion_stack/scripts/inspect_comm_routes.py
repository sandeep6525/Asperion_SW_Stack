with open('app/api/communications.py', 'r', encoding='utf-8') as f:
    text = f.read()

import re
routes = re.findall(r'@router\.(get|post|put|delete|patch)\(["\']([^"\']+)["\']', text)
for method, path in routes:
    print(f'{method.upper():6} {path}')
