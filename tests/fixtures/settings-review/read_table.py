"""Reads a local review upload from stdin. Standard output contains only the first sheet."""
import csv
import io
import json
import sys
import zipfile

from openpyxl import load_workbook
import xlrd

def read_rows(extension, data):
    if extension == "xlsx":
        with zipfile.ZipFile(io.BytesIO(data)) as archive:
            if sum(entry.file_size for entry in archive.infolist()) > 16 * 1024 * 1024:
                raise ValueError("A planilha descompactada excede o limite da prévia.")
        workbook = load_workbook(io.BytesIO(data), read_only=True, data_only=True)
        try:
            sheet = workbook.worksheets[0]
            if sheet.max_column and sheet.max_column > 80:
                raise ValueError("Use até 80 colunas.")
            return sheet.title, list(sheet.iter_rows(max_row=min(sheet.max_row or 1002,1002), max_col=min(sheet.max_column or 80,80), values_only=True))
        finally:
            workbook.close()
    if extension == "xls":
        book = xlrd.open_workbook(file_contents=data, on_demand=True)
        try:
            sheet = book.sheet_by_index(0)
            if sheet.ncols > 80:
                raise ValueError("Use até 80 colunas.")
            return sheet.name, [sheet.row_values(i) for i in range(min(sheet.nrows,1002))]
        finally:
            book.release_resources()
    body = data.decode("utf-8-sig")
    dialect = csv.Sniffer().sniff(body.splitlines()[0], delimiters=";,\t")
    return "CSV", list(csv.reader(io.StringIO(body), dialect))

try:
    title, rows = read_rows(sys.argv[1], sys.stdin.buffer.read(2 * 1024 * 1024 + 1))
    if len(rows) > 1001:
        raise ValueError("Use até mil itens por arquivo.")
    print(json.dumps({"sheet": title, "rows": rows}, default=str))
except Exception:
    sys.exit("Não foi possível ler a primeira aba. Confira o formato e o limite de mil linhas.")
