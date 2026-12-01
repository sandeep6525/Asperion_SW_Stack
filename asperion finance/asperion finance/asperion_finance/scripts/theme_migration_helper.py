import os
import re
from pathlib import Path

ROOT = Path("frontend/src")

# Replacements to apply:
# In pages and components:
# 1. Page Header containers:
#    replace: bg-gradient-to-r from-[#071324] via-[#0b1c36] to-[#0c2445] -> bg-[#10243A]
#    replace: from-[#071324] via-[#0c1e36] to-[#0d2847] -> bg-[#10243A]
# 2. Card background:
#    bg-[#09172c] -> bg-white
#    bg-[#0b1528] (when not sidebar) -> bg-white
#    bg-[#071324] (in cards) -> bg-[#F8FAFC]
# 3. Card borders:
#    border-slate-800 -> border-[#E2E8F0]
#    border-slate-700 -> border-[#E2E8F0]
# 4. Text colors inside cards:
#    text-white -> text-[#10243A] (for titles/values), text-white on dark badges is ok
# 5. Table headers & stripes:
#    bg-[#0b172a] -> bg-[#F8FAFC]
#    text-slate-300 -> text-[#172B4D]
#    text-slate-400 -> text-[#64748B]
#    divide-slate-800 -> divide-[#E2E8F0]

print("Script template ready.")
