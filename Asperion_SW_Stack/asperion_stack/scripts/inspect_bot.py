with open('app/api/communications.py', 'r', encoding='utf-8') as f:
    text = f.read()

idx = text.find('def _handle_bot_response')
if idx != -1:
    print(text[idx:idx+1200])
