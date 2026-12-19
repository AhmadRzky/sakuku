#!/usr/bin/env python3
"""Bikin SakuKu.xlsx: versi Excel/WPS dari aplikasi SakuKu.

Isi transaksi di sheet Transaksi, dashboard dan diagramnya hitung sendiri.
"""
from datetime import date

from openpyxl import Workbook
from openpyxl.chart import BarChart, Reference
from openpyxl.formatting.rule import CellIsRule, DataBarRule
from openpyxl.styles import Alignment, Border, Font, PatternFill, Protection, Side
from openpyxl.utils import get_column_letter
from openpyxl.worksheet.datavalidation import DataValidation

GREEN = "1D7A4F"
GREEN_SOFT = "E3F2E9"
RED = "B33A3A"
RED_SOFT = "FAE8E8"
AMBER_SOFT = "F7ECD2"
INK = "17211A"
MUTED = "68736B"
LINE = "DDE5DD"
RP = '"Rp"#,##0'
ROWS = 300  # baris transaksi yang disiapkan

WALLETS = ["Tunai", "Bank", "ShopeePay", "OVO", "GoPay", "DANA", "E-wallet lain",
           "BCA", "BRI", "Mandiri"]
EXPENSE_CATS = ["Makan", "Transport", "Belanja", "Tagihan", "Hiburan",
                "Kesehatan", "Lain-lain"]
INCOME_CATS = ["Gaji", "Bonus", "Usaha", "Lain-lain"]
ALL_CATS = EXPENSE_CATS + [c for c in INCOME_CATS if c not in EXPENSE_CATS]

thin = Side(style="thin", color=LINE)
border = Border(left=thin, right=thin, top=thin, bottom=thin)
title_font = Font(name="Calibri", size=20, bold=True, color=INK)
head_font = Font(name="Calibri", size=11, bold=True, color="FFFFFF")
label_font = Font(name="Calibri", size=11, bold=True, color=MUTED)
big_font = Font(name="Calibri", size=16, bold=True, color=INK)


def style_header(ws, row, cols, fill=GREEN):
    for c in range(1, cols + 1):
        cell = ws.cell(row=row, column=c)
        cell.font = head_font
        cell.fill = PatternFill("solid", fgColor=fill)
        cell.alignment = Alignment(horizontal="center", vertical="center")
        cell.border = border


def widths(ws, spec):
    for col, w in spec.items():
        ws.column_dimensions[col].width = w


wb = Workbook()

# ---------- Sheet daftar (dompet & kategori) ----------
lists = wb.active
lists.title = "Daftar"
lists["A1"] = "Dompet"
lists["B1"] = "Kategori"
for i, w in enumerate(WALLETS, start=2):
    lists.cell(row=i, column=1, value=w)
for i, c in enumerate(ALL_CATS, start=2):
    lists.cell(row=i, column=2, value=c)
style_header(lists, 1, 2)
widths(lists, {"A": 18, "B": 18})
lists["A14"] = "Tambah dompet sendiri di kolom A, misalnya nama bank kamu."
lists["A14"].font = Font(name="Calibri", size=10, italic=True, color=MUTED)
lists.sheet_state = "hidden"

# ---------- Sheet transaksi ----------
tx = wb.create_sheet("Transaksi")
headers = ["Tanggal", "Jenis", "Kategori", "Dompet", "Jumlah (Rp)", "Catatan"]
for i, h in enumerate(headers, start=1):
    tx.cell(row=1, column=i, value=h)
style_header(tx, 1, len(headers))
tx.row_dimensions[1].height = 24
widths(tx, {"A": 13, "B": 14, "C": 14, "D": 14, "E": 16, "F": 26})
tx.sheet_view.zoomScale = 100
tx.sheet_view.showGridLines = False
tx.freeze_panes = "A2"
tx.auto_filter.ref = f"A1:F{ROWS + 1}"
tx.sheet_properties.tabColor = GREEN

today = date.today()
examples = [
    (date(today.year, today.month, 1), "Pemasukan", "Gaji", "Bank", 4500000, "Gaji bulan ini"),
    (today, "Pengeluaran", "Makan", "Tunai", 25000, "Nasi padang"),
    (today, "Pengeluaran", "Transport", "GoPay", 15000, "Bensin"),
    (today, "Pengeluaran", "Tagihan", "Bank", 120000, "Listrik"),
]
for r in range(2, ROWS + 2):
    tx.cell(row=r, column=1).number_format = "DD/MM/YYYY"
    tx.cell(row=r, column=5).number_format = RP
    for c in range(1, 7):
        tx.cell(row=r, column=c).border = border
for i, row in enumerate(examples, start=2):
    for c, v in enumerate(row, start=1):
        tx.cell(row=i, column=c, value=v)

dv_type = DataValidation(type="list", formula1='"Pemasukan,Pengeluaran"',
                         allow_blank=True, showDropDown=False)
dv_cat = DataValidation(type="list", formula1=f"Daftar!$B$2:$B${1 + len(ALL_CATS)}",
                        allow_blank=True, showDropDown=False)
dv_wallet = DataValidation(type="list", formula1="Daftar!$A$2:$A$40",
                           allow_blank=True, showDropDown=False)
for dv, rng in [(dv_type, f"B2:B{ROWS + 1}"), (dv_cat, f"C2:C{ROWS + 1}"),
                (dv_wallet, f"D2:D{ROWS + 1}")]:
    tx.add_data_validation(dv)
    dv.add(rng)
tx.conditional_formatting.add(
    f"E2:E{ROWS + 1}",
    CellIsRule(operator="greaterThan", formula=["0"],
               font=Font(color=INK, bold=True)))

# ---------- Dashboard (satu kolom, enak di HP) ----------
dash = wb.create_sheet("Dashboard", 0)
dash.sheet_properties.tabColor = GREEN
dash.sheet_view.showGridLines = False
dash.sheet_view.zoomScale = 115
widths(dash, {"A": 24, "B": 24})
dash.merge_cells("A1:B1")
dash["A1"] = "SakuKu"
dash["A1"].font = title_font
dash.merge_cells("A2:B2")
dash["A2"] = "Isi di sheet Transaksi, dashboard hitung sendiri."
dash["A2"].font = Font(name="Calibri", size=11, color=MUTED)
dash["A2"].alignment = Alignment(wrap_text=True)
dash.row_dimensions[2].height = 30
dash["A3"] = "Bulan laporan:"
dash["A3"].font = label_font
dash["B3"] = date(today.year, today.month, 1)
dash["B3"].number_format = "MMMM YYYY"
dash["B3"].font = Font(name="Calibri", size=12, bold=True, color=GREEN)
dash["B3"].alignment = Alignment(horizontal="center")
dash["B3"].fill = PatternFill("solid", fgColor=GREEN_SOFT)
dash["B3"].border = border
dash["B3"].protection = Protection(locked=False)

month_start = "DATE(YEAR($B$3),MONTH($B$3),1)"
month_end = "DATE(YEAR($B$3),MONTH($B$3)+1,1)"
cards = [
    ("Pemasukan", "Pemasukan", GREEN_SOFT),
    ("Pengeluaran", "Pengeluaran", RED_SOFT),
    ("Sisa bulan ini", None, AMBER_SOFT),
]
card_value_rows = []
row = 5
for label, kind, fill in cards:
    dash.merge_cells(f"A{row}:B{row}")
    lab = dash[f"A{row}"]
    lab.value = label
    lab.font = label_font
    lab.alignment = Alignment(horizontal="center")
    dash.merge_cells(f"A{row + 1}:B{row + 1}")
    val = dash[f"A{row + 1}"]
    if kind:
        val.value = (f'=SUMIFS(Transaksi!$E:$E,Transaksi!$B:$B,"{kind}",'
                     f'Transaksi!$A:$A,">="&{month_start},Transaksi!$A:$A,"<"&{month_end})')
    else:
        val.value = f"=A{card_value_rows[0]}-A{card_value_rows[1]}"
    val.number_format = RP
    val.font = Font(name="Calibri", size=18, bold=True, color=INK)
    val.alignment = Alignment(horizontal="center", vertical="center")
    dash.row_dimensions[row + 1].height = 32
    for r in (row, row + 1):
        for cc in ("A", "B"):
            dash[f"{cc}{r}"].fill = PatternFill("solid", fgColor=fill)
            dash[f"{cc}{r}"].border = border
    card_value_rows.append(row + 1)
    row += 3

cat_title_row = row
dash.cell(row=cat_title_row, column=1, value="Pengeluaran per kategori").font = \
    Font(name="Calibri", size=13, bold=True, color=INK)
dash.merge_cells(f"A{cat_title_row}:B{cat_title_row}")
head_row = cat_title_row + 1
dash.cell(row=head_row, column=1, value="Kategori")
dash.cell(row=head_row, column=2, value="Jumlah")
style_header(dash, head_row, 2)
for i, cat in enumerate(EXPENSE_CATS):
    r = head_row + 1 + i
    dash.cell(row=r, column=1, value=cat).border = border
    c = dash.cell(row=r, column=2)
    c.value = (f'=SUMIFS(Transaksi!$E:$E,Transaksi!$B:$B,"Pengeluaran",'
               f'Transaksi!$C:$C,$A{r},Transaksi!$A:$A,">="&{month_start},'
               f'Transaksi!$A:$A,"<"&{month_end})')
    c.number_format = RP
    c.border = border
last_cat_row = head_row + len(EXPENSE_CATS)
CAT_FIRST_ROW = head_row + 1

chart = BarChart()
chart.type = "col"
chart.title = "Diagram pengeluaran per kategori"
chart.legend = None
chart.height = 6.5
chart.width = 11
data = Reference(dash, min_col=2, min_row=head_row, max_row=last_cat_row)
cats = Reference(dash, min_col=1, min_row=CAT_FIRST_ROW, max_row=last_cat_row)
chart.add_data(data, titles_from_data=True)
chart.set_categories(cats)
chart_row = last_cat_row + 2
dash.add_chart(chart, f"A{chart_row}")

wallet_start = chart_row + 16
dash.cell(row=wallet_start, column=1, value="Saldo per dompet").font = \
    Font(name="Calibri", size=13, bold=True, color=INK)
dash.merge_cells(f"A{wallet_start}:B{wallet_start}")
dash.cell(row=wallet_start + 1, column=1, value="Dompet")
dash.cell(row=wallet_start + 1, column=2, value="Saldo")
style_header(dash, wallet_start + 1, 2)
for i, w in enumerate(WALLETS):
    r = wallet_start + 2 + i
    dash.cell(row=r, column=1, value=w).border = border
    c = dash.cell(row=r, column=2)
    c.value = (f'=SUMIFS(Transaksi!$E:$E,Transaksi!$D:$D,$A{r},Transaksi!$B:$B,"Pemasukan")'
               f'-SUMIFS(Transaksi!$E:$E,Transaksi!$D:$D,$A{r},Transaksi!$B:$B,"Pengeluaran")')
    c.number_format = RP
    c.border = border
dash.conditional_formatting.add(
    f"B{wallet_start + 2}:B{wallet_start + 1 + len(WALLETS)}",
    CellIsRule(operator="lessThan", formula=["0"], font=Font(color=RED, bold=True)))
dash.protection.sheet = True
dash.protection.enable()
dash.sheet_properties.pageSetUpPr.fitToPage = True
dash.page_setup.orientation = "portrait"
dash.page_setup.paperSize = dash.PAPERSIZE_A4
dash.page_setup.fitToWidth = 1
dash.page_setup.fitToHeight = 0
dash.print_area = f"A1:B{wallet_start + 1 + len(WALLETS)}"

# ---------- Budget ----------
budget = wb.create_sheet("Budget")
widths(budget, {"A": 18, "B": 18, "C": 18, "D": 14, "E": 22})
budget.merge_cells("A1:E1")
budget["A1"] = "Budget per kategori (bulan yang sama dengan Dashboard)"
budget["A1"].font = Font(name="Calibri", size=13, bold=True, color=INK)
for i, h in enumerate(["Kategori", "Budget (Rp)", "Terpakai (Rp)", "Persen", "Status"], start=1):
    budget.cell(row=2, column=i, value=h)
style_header(budget, 2, 5)
for i, cat in enumerate(EXPENSE_CATS, start=3):
    budget.cell(row=i, column=1, value=cat).border = border
    b = budget.cell(row=i, column=2)
    b.number_format = RP
    b.border = border
    used = budget.cell(row=i, column=3)
    used.value = f"=Dashboard!B{CAT_FIRST_ROW + (i - 3)}"
    used.number_format = RP
    used.border = border
    pct = budget.cell(row=i, column=4)
    pct.value = f'=IF(B{i}=0,"",C{i}/B{i})'
    pct.number_format = "0%"
    pct.border = border
    status = budget.cell(row=i, column=5)
    status.value = (f'=IF(B{i}=0,"Belum diisi",IF(D{i}>=1,"Lewat budget",'
                    f'IF(D{i}>=0.8,"Hampir habis","Aman")))')
    status.border = border
budget.conditional_formatting.add(
    f"D3:D{2 + len(EXPENSE_CATS)}",
    DataBarRule(start_type="num", start_value=0, end_type="num", end_value=1,
                color=GREEN))

# ---------- Hutang piutang ----------
debt = wb.create_sheet("Hutang Piutang")
widths(debt, {"A": 22, "B": 18, "C": 17, "D": 15, "E": 13, "F": 30})
debt.merge_cells("A1:F1")
debt["A1"] = "Catatan hutang dan piutang"
debt["A1"].font = Font(name="Calibri", size=13, bold=True, color=INK)
for i, h in enumerate(["Nama orang", "Jenis", "Jumlah (Rp)", "Tanggal bayar",
                       "Lunas?", "Catatan"], start=1):
    debt.cell(row=2, column=i, value=h)
style_header(debt, 2, 6)
for r in range(3, 53):
    debt.cell(row=r, column=3).number_format = RP
    debt.cell(row=r, column=4).number_format = "DD/MM/YYYY"
    for c in range(1, 7):
        debt.cell(row=r, column=c).border = border
dv_debt = DataValidation(type="list", formula1='"Aku hutang,Piutang"',
                         allow_blank=True, showDropDown=False)
dv_paid = DataValidation(type="list", formula1='"Belum,Sudah"',
                         allow_blank=True, showDropDown=False)
debt.add_data_validation(dv_debt)
dv_debt.add("B3:B52")
debt.add_data_validation(dv_paid)
dv_paid.add("E3:E52")
debt["A54"] = "Hutang belum lunas:"
debt["A54"].font = label_font
debt["C54"] = '=SUMIFS(C3:C52,B3:B52,"Aku hutang",E3:E52,"<>Sudah")'
debt["C54"].number_format = RP
debt["C54"].font = big_font
debt["A55"] = "Piutang belum lunas:"
debt["A55"].font = label_font
debt["C55"] = '=SUMIFS(C3:C52,B3:B52,"Piutang",E3:E52,"<>Sudah")'
debt["C55"].number_format = RP
debt["C55"].font = big_font

# ---------- Target nabung ----------
goal = wb.create_sheet("Target Nabung")
widths(goal, {"A": 26, "B": 18, "C": 18, "D": 14, "E": 18})
goal.merge_cells("A1:E1")
goal["A1"] = "Target nabung"
goal["A1"].font = Font(name="Calibri", size=13, bold=True, color=INK)
for i, h in enumerate(["Nama target", "Target (Rp)", "Terkumpul (Rp)",
                       "Progres", "Kurang (Rp)"], start=1):
    goal.cell(row=2, column=i, value=h)
style_header(goal, 2, 5)
for r in range(3, 23):
    for c in range(1, 6):
        goal.cell(row=r, column=c).border = border
    goal.cell(row=r, column=2).number_format = RP
    goal.cell(row=r, column=3).number_format = RP
    pct = goal.cell(row=r, column=4)
    pct.value = f'=IF(B{r}=0,"",MIN(1,C{r}/B{r}))'
    pct.number_format = "0%"
    kurang = goal.cell(row=r, column=5)
    kurang.value = f'=IF(B{r}=0,"",MAX(0,B{r}-C{r}))'
    kurang.number_format = RP
goal.conditional_formatting.add(
    "D3:D22",
    DataBarRule(start_type="num", start_value=0, end_type="num", end_value=1,
                color=GREEN))

# ---------- Tagihan rutin ----------
bill = wb.create_sheet("Tagihan Rutin")
widths(bill, {"A": 26, "B": 18, "C": 16, "D": 15, "E": 22})
bill.merge_cells("A1:E1")
bill["A1"] = "Pengingat tagihan rutin"
bill["A1"].font = Font(name="Calibri", size=13, bold=True, color=INK)
for i, h in enumerate(["Nama tagihan", "Jumlah (Rp)", "Jatuh tempo tgl",
                       "Dompet", "Status bulan ini"], start=1):
    bill.cell(row=2, column=i, value=h)
style_header(bill, 2, 5)
for r in range(3, 23):
    for c in range(1, 6):
        bill.cell(row=r, column=c).border = border
    bill.cell(row=r, column=2).number_format = RP
    status = bill.cell(row=r, column=5)
    status.value = (f'=IF(A{r}="","",IF(DAY(TODAY())>C{r},"Lewat jatuh tempo",'
                    f'IF(C{r}-DAY(TODAY())<=3,"Sebentar lagi","Belum jatuh tempo")))')
dv_bill_wallet = DataValidation(type="list", formula1="Daftar!$A$2:$A$40",
                                allow_blank=True, showDropDown=False)
bill.add_data_validation(dv_bill_wallet)
dv_bill_wallet.add("D3:D22")

wb.active = wb["Dashboard"]
wb.save("SakuKu.xlsx")
print("SakuKu.xlsx jadi")
