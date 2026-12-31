"""Independently check the public fixture. No network or persistent database."""
from decimal import Decimal
from pathlib import Path
from csv import DictReader
from sqlite3 import connect
import json
import openpyxl

def validate():
    folder=Path('docs/samples')
    records=list(DictReader((folder/'Subscriptions.csv').read_text(encoding='utf-8-sig').splitlines()))
    db=connect(':memory:')
    db.execute('CREATE TABLE snapshots(account TEXT, month TEXT, cents INTEGER, PRIMARY KEY (account,month))')
    db.executemany('INSERT INTO snapshots VALUES(?,?,?)',((r['account'],r['month'],int(Decimal(r['mrr_usd'])*100)) for r in records))
    sql=Path('tools/check.sql').read_text(encoding='utf8')
    res=db.execute(sql)
    keys=[j[0] for j in res.description]
    bridge=[dict(zip(keys,r)) for r in res.fetchall()]
    public=json.loads((folder/'checks.json').read_text())
    assert bridge==public['movements']
    q="""WITH ordered AS (SELECT *,min(CASE WHEN cents>0 THEN month END) OVER (PARTITION BY account) AS joined FROM snapshots)
         SELECT joined,month,sum(cents>0),count(*) FROM ordered WHERE month>=joined GROUP BY joined,month ORDER BY joined,month"""
    cells=[list(r) for r in db.execute(q)]
    assert cells==public['cohorts']
    book=openpyxl.load_workbook(folder/'Renewmap.xlsx',data_only=True)
    formulas=openpyxl.load_workbook(folder/'Renewmap.xlsx',data_only=False)
    for i,row in enumerate(bridge,2):
        for k,col in zip(['start','new','expansion','return','contraction','churn','end'],'BCDEFGH'):
            assert round(book['Movements'][col+str(i)].value*100)==row[k]
        assert book['Movements']['J'+str(i)].value==0
        assert formulas['Movements']['J'+str(i)].data_type=='f'
    matrix=book['Retention']
    months=[r['m'] for r in bridge]
    for first,month,active,count in cells:
        rate=matrix.cell(months.index(first)+2,months.index(month)-months.index(first)+3).value
        assert abs(rate-active/count)<1e-10
    assert book['Accounts'].max_row==len({r['account'] for r in records})+1
    print(f"{len(records)} observations, {book['Accounts'].max_row-1} accounts, {len(bridge)} reconciled bridges and {len(cells)} retained cohorts / ages. All checks passed.")
if __name__=="__main__":
    validate()
