# 학원 도서 목록 엑셀(book.xlsx) -> books.js 로 바꾸는 도구
# 사용법: python3 tools/make_books.py book.xlsx books.js
# 엑셀 칸: 종류([AR]/[자체]) · ATOS · 도서명 · ISBN · 보유수 · QUIZ
# - ATOS가 비었거나 0인 책은 뺌 (추천에 쓰지 않음, AR 지수를 지어내지 않음)
# - 같은 제목은 한 권으로 합치고 보유수는 더함 ([AR] 줄의 ATOS·QUIZ를 우선)
import sys, json, openpyxl

def num(x):
    try:
        return float(x)
    except (TypeError, ValueError):
        return None

def main(src, dst):
    wb = openpyxl.load_workbook(src, read_only=True, data_only=True)
    ws = next((w for w in wb.worksheets if next(w.iter_rows(max_row=1, values_only=True))[0] == '종류'), wb.active)
    books, skipped = {}, 0
    for r in ws.iter_rows(min_row=2, values_only=True):
        kind, atos, title, _isbn, copies, quiz = (list(r) + [None] * 6)[:6]
        title = ' '.join(str(title).split()) if title is not None else ''
        atos = num(atos)
        if not title or not atos:
            skipped += 1
            continue
        is_ar = 'AR' in str(kind or '')
        quiz = int(num(quiz)) if num(quiz) else None
        copies = int(num(copies) or 0)
        key = title.lower()
        b = books.get(key)
        if b is None:
            books[key] = [title, round(atos, 1), 'A' if is_ar else 'S', quiz, copies]
        else:
            b[4] += copies
            if is_ar and b[2] != 'A':
                b[1], b[2] = round(atos, 1), 'A'
            if quiz and not b[3]:
                b[3] = quiz
    rows = sorted(books.values(), key=lambda b: (b[1], b[0].lower()))
    with open(dst, 'w', encoding='utf-8') as f:
        f.write('/* 아이비어학원 보유 도서 (자동 생성: tools/make_books.py). 칸: [제목, ATOS, A=AR책/S=자체, QUIZ 번호, 보유수] */\n')
        f.write('var IVY = window.IVY = window.IVY || {};\nIVY.books = [\n')
        f.write(',\n'.join(json.dumps(b, ensure_ascii=False) for b in rows))
        f.write('\n];\n')
    print('books', len(rows), 'skipped rows', skipped)

if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
