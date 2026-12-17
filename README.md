# 刊会查 · VenueAtlas

在 Google 学术、DBLP、PubMed 与 arXiv 论文旁显示会议和期刊等级。支持 Microsoft Edge 和 Google Chrome。

[下载 v1.0.12 公开版 ZIP](https://github.com/zhanz5/VenueAtlas/releases/download/v1.0.12/VenueAtlas-1.0.12-public.zip) · [查看发行页](https://github.com/zhanz5/VenueAtlas/releases/tag/v1.0.12)

![刊会查扩展弹窗](docs/popup.png)

## 安装

1. 解压发行页中的 `VenueAtlas-1.0.12-public.zip`，将文件夹保存在固定位置。
2. 打开 `edge://extensions` 或 `chrome://extensions`，启用「开发者模式」，点击「加载已解压的扩展程序」，选择包含 `manifest.json` 的目录。如果下载了整个仓库，请选择其中的 `extension` 文件夹。
3. 刷新已打开的学术页面。点击工具栏扩展图标即可搜索 CVPR、TPAMI、ICLR 等名称，也可单独开关网页标签。

**GitHub 公开版默认开启 DBLP 自动查询。** 即使 Google 学术作者主页没有「所有版本」链接，扩展也会尝试查找预印本的正式刊会。查询时会将论文标题发送给 DBLP。可在弹窗中关闭此项，更新时保留已保存的开关设置。

从旧版升级时，请确认扩展管理页显示的版本为 1.0.12。如果浏览器加载的是旧版的独立副本，请改为加载新版解压目录，并停用旧版以免重复标注。

## 数据和颜色

| 来源 | 版本 | 说明 |
|---|---|---|
| [CCF 推荐目录](https://www.ccf.org.cn/Academic_Evaluation/By_category/) | 第七版，2026-03-31 | 386 条会议、295 条期刊，合并了 4 条跨领域重复期刊 |
| [ICORE](https://portal.core.edu.au/conf-ranks/?source=ICORE2026) | 2026 | 825 条有等级的会议，保留 Australasian 等地区标识 |
| 中科院分区 | 2025 升级版 | 仅在用户本地导入后显示大类分区、小类和 Top |
| [DBLP](https://api.dblp.org/v1/) | 实时查询 | 查找预印本的正式版，默认开启 |
| [Crossref](https://www.crossref.org/documentation/retrieve-metadata/rest-api/) | 实时查询 | 核对被截断或未识别的论文出处 |

CCF A 和 1 区用砖红色，B 和 2 区用紫罗兰色，C 和 3 区用深蓝色。4 区用深灰，ICORE 用靛蓝。三个目录独立匹配，鼠标悬停可查看详情。等级使用上述版本，未按论文发表年份回溯。

## 本地导入分区

公开版不含中科院分区表。请只使用你有权处理的文件，并遵守提供方的使用范围。

1. 将 2025 年表格的「期刊汇总」工作表另存为 **CSV UTF-8**，保留首行列名。
2. 点击插件弹窗里的「导入 CSV」，选择文件。页面会显示导入数量。可在同一页面替换或清除数据。
3. 重新打开弹窗，按完整期刊名称或 ISSN 检索。导入数据保存在当前浏览器的扩展本地存储中。

必填列为 `刊名` 和 `大类分区`（1 至 4）。可选列为 `ISSN`、`中文刊名`、`大类学科`、`Top` 和 `小类分区明细`。请使用期刊全称，重名和异名可能影响匹配。

## 查询预印本的正式版

启用 DBLP 后，Google 学术搜索结果、作者主页或详情页中的预印本进入可视范围时，扩展会自动向 `api.dblp.org` 发送规范化标题，查询正式发表版本。第一作者和年份在本机核对，查询不附带作者列表、页面地址或 Cookie。若没有匹配结果且 Crossref 已开启，会尝试用 Crossref 补查。无法确认时不显示标签。

Google 学术的主结果为预印本时，扩展会比对同页和已打开的「所有版本」条目。按题名、第一作者姓氏和年份核对，优先采用可识别的出版商版本。若有多个冲突的正式出处则留空。点击刊会名称可打开已确认的出版链接。版本匹配只在浏览器会话中暂存，不会下载论文目录或批量抓取 Google 学术。

## 隐私

检索与分区匹配在本机运行。导入的表格不会上传。公开版的 Crossref 默认开启。对于本地未识别的可见条目，如果带有 DOI、出处被截断或属于 Google 学术中的预印本，扩展会尝试补查。点击「查出处」也会触发查询。补查会将相应 DOI 或论文标题发送至 `api.crossref.org`。在弹窗中关闭 Crossref 和 DBLP 即可停止所有联网补查。

网页结构变化、缩写歧义和元数据缺失均可能导致漏标或误标，认定前请核对原始目录。

## 开发

直接加载 `extension/` 即可使用。运行测试需要 Node.js 和 Playwright，在仓库根目录执行以下命令。

```sh
npm install --no-save --package-lock=false playwright
npx playwright install chromium
node tools/test.cjs
node tools/test-citations.cjs
node tools/test-clipping.cjs
node tools/test-versions.cjs
node tools/test-auto.cjs
node tools/test-auto.cjs extension --profile
```

可设置环境变量 `TEST_BROWSER=msedge` 使用已安装的 Edge 测试。测试在临时浏览器配置中运行，使用模拟网页和测试数据。

若要重建内置目录，请将 [CCF 结构化目录](https://github.com/qirunzeng/VenueRank-Lens/blob/3b417d44e544e026322c349c61f1a47606c1901d/WebExtension/catalog.json) 与 [ICORE 官方 CSV 导出](https://portal.core.edu.au/conf-ranks/?search=&by=all&source=ICORE2026&do=Export) 分别放到 `sources/catalog.json` 和 `sources/icore.csv`，运行 `python tools/build.py`。脚本会校验所列版本的条目数。

CCF 结构化目录来源于 qirunzeng 的 VenueRank Lens，保留[第三方 MIT 声明](extension/data/NOTICE.txt)。各目录及名称归各自权利人所有。刊会查为独立项目，与各评级机构无隶属关系。
