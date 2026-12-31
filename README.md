# Renewmap · Subscription retention in SQL and Excel

[Open the demo](https://samuelnnorto-crypto.github.io/renewmap-retention/) · [30-second walkthrough](https://samuelnnorto-crypto.github.io/renewmap-retention/media/Renewmap.mp4) · [Two-page case study](docs/media/Renewmap.pdf) · [简体中文](#简体中文)

**Why did revenue fall when new subscriptions grew?** Renewmap traces monthly recurring revenue (MRR) back to the accounts that changed. Investigate a weak month, export the affected accounts and hand off a four-sheet workbook with check formulas.

![Monthly recurring revenue bridge above a cohort retention heatmap](docs/media/Renewmap-Cover.png)

## Reconcile August

The [fictional CSV](docs/samples/Subscriptions.csv) contains 1,029 monthly records for 187 accounts. The sample opens in August 2026.

| Opening MRR | New | Expansion | Reactivated | Contraction | Churn | Closing MRR |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| $12,716 | +$1,154 | +$570 | +$237 | −$180 | −$2,248 | **$12,249** |

1. Select **Review exits**. The 22 accounts that went to zero explain $2,248 of lost MRR. Export their IDs and compare prior and current amounts. Net revenue fell **$467**.
2. Select April at M5. Nine of 20 original customers were active in September. A returning customer stays in the cohort of the first positive month.
3. Export the [Excel workbook](docs/samples/Renewmap.xlsx). The Movements, Retention, Accounts and Events sheets connect monthly balances, cohort percentages and customer changes. Import a revised CSV to regenerate all sheets.

## Input and definitions

Use UTF-8 CSV with the exact header `account,month,mrr_usd`. Supply one record per account and month from the first payment onward. Use a positive decimal amount with at most two decimal places or an explicit zero for inactivity. A missing row stops import. Provide 2–18 consecutive months, up to 2,000 accounts and 20,000 records within the 1.2 MB limit. Use anonymous test IDs. Analysis runs in the tab.

Net revenue retention = (closing − new − reactivated) / opening. Customer churn = accounts dropping to zero / previously paying accounts. Cohorts use first observed payment, so partial history changes the interpretation. The [SQLite query](tools/check.sql) independently recalculates movements in cents. Compare with [expected values](docs/samples/checks.json).

## Run and verify

Use Node.js 24 or newer from the project root. The built site is included in `docs/`. Edit `src/` for application logic. The checks in `tests/` cover both business rules and interactions. Run the last two commands in a Python 3.12 virtual environment. The audit compares all nine monthly reconciliations and 45 cohort cells with SQLite, then reads workbook formulas and saved values with openpyxl.

```sh
npm ci
npm run build
npm test
python -m pip install -r requirements.txt
python tools/verify.py
```

Start the demo with `npm start` and visit [localhost](http://127.0.0.1:4173/). For the optional end-to-end check, run `npx playwright install chromium` once and then `npm run test:browser`. It starts its own loopback server and checks 1360 px and 375 px layouts. An installed Edge browser can also be selected with the `BROWSER_CHANNEL` environment variable set to `msedge`.

Independent portfolio prototype developed and tested with Codex assistance. All examples are fictional. Font and bundled library notices are included in `docs/`.

---

## 简体中文

### Renewmap · SQL 与 Excel 订阅留存分析

[在线操作](https://samuelnnorto-crypto.github.io/renewmap-retention/) · [30 秒实录](https://samuelnnorto-crypto.github.io/renewmap-retention/media/Renewmap.mp4) · [两页英文案例](docs/media/Renewmap.pdf)

**新增了订阅收入，为什么当月总额还在下降？** Renewmap 把月度经常性收入（MRR）的变化追溯到具体账户。可筛查下滑月份，导出受影响账户，并交付带校验公式的四表 Excel 工作簿。

### 核对八月

[虚构 CSV](docs/samples/Subscriptions.csv) 有 187 个账户、1,029 条月度记录。默认展示 2026 年 8 月，单位为美元。

| 期初 MRR | 新增 | 增购 | 恢复订阅 | 降档 | 流失 | 期末 MRR |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 12,716 | +1,154 | +570 | +237 | −180 | −2,248 | **12,249** |

1. 查看流失清单。22 个账户从付费变为零，共减少 2,248 美元。可导出编号并核对前后金额。全月 MRR 净减少 **467 美元**。
2. 选择 4 月分组的 M5。9 月仍有 20 人中的 9 人付费。曾中断又回归的客户仍属于首次付费时的分组。
3. 导出 [Excel 工作簿](docs/samples/Renewmap.xlsx)。Movements、Retention、Accounts、Events 分别展示月度变动、留存比例、账户和明细。原数据修改后可重新导入 CSV 生成整份报告。

### 输入与口径

使用 UTF-8 CSV，列头为 `account,month,mrr_usd`。首次付费后每个账户每月一行，正金额保留最多两位小数，暂停付费时明确填 0，缺行则停止导入。支持连续 2–18 个月、最多 2,000 个账户和 20,000 行，限 1.2 MB。请使用匿名测试编号，计算在本标签页完成。

净收入留存率 =（期末 − 新增 − 恢复订阅）/ 期初。客户流失率 = 本月归零账户数 / 上月付费账户数。首次观察到的付费月份决定分组，历史不完整会改变解读。[SQLite 查询](tools/check.sql)按美分独立复算，可对照[预期结果](docs/samples/checks.json)。

### 运行和验证

请在项目根目录使用 Node.js 24 或更新版本。`docs/` 内含构建好的静态站点，程序逻辑位于 `src/`，业务规则和操作测试位于 `tests/`。最后两条命令请在 Python 3.12 虚拟环境执行。复核脚本用 SQLite 检查全部 9 个月和 45 个留存单元格，再用 openpyxl 读回工作簿中的公式和缓存值。

```sh
npm ci
npm run build
npm test
python -m pip install -r requirements.txt
python tools/verify.py
```

执行 `npm start` 后打开[本地演示](http://127.0.0.1:4173/)。可选的端到端测试需先用 `npx playwright install chromium` 安装一次测试浏览器，再运行 `npm run test:browser`。测试会自行启动本机服务，检查 1360 和 375 像素两种布局。若已安装 Edge，也可将环境变量 `BROWSER_CHANNEL` 设为 `msedge`。

独立作品原型，由 Codex 辅助开发和测试。全部案例均为虚构样例，字体及打包依赖的许可说明收录在 `docs/`。
