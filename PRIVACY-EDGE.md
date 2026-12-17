# 刊会查 · VenueAtlas 隐私政策

适用于 Microsoft Edge 加载项版 1.0.6。更新于 2026 年 12 月 17 日。English below.

## 本机处理

扩展在受支持的 Google 学术、DBLP、PubMed 和 arXiv 页面读取论文条目中的标题、作者与出处文本、年份、出版链接和 DOI，用于识别会议或期刊并在页面显示等级。弹窗中的检索词仅用于本地查询。扩展不会要求注册账号，不读取浏览历史数据库，不设置广告或分析追踪，也不会向开发者发送浏览记录。

开关设置和从 CSV 导入的期刊字段保存在当前浏览器配置的扩展本地存储中，直至被替换、清除或卸载。导入的表格不会上传。可在弹窗「中科院分区」中管理或清除已导入的数据。卸载扩展可删除扩展的本地存储，不会删除你选择的原始文件。

Google 学术的主结果为预印本时，扩展会比对同页和已打开的「所有版本」条目。按题名、第一作者姓氏和年份核对，优先采用可识别的出版商版本。若有多个冲突的正式出处则留空。点击刊会名称可打开已确认的出版链接。版本匹配只在浏览器会话中暂存，不会下载论文目录或批量抓取 Google 学术。

## 可选的 DBLP 查询

DBLP 默认关闭，需要单独选择「同意并开启」。启用 DBLP 后，Google 学术搜索结果、作者主页或详情页中的预印本进入可视范围时，扩展会自动向 api.dblp.org 发送规范化标题，查询正式发表版本。第一作者和年份在本机核对，查询不附带作者列表、页面地址或 Cookie。若没有匹配结果且 Crossref 已开启，会尝试用 Crossref 补查。无法确认时不显示标签。DBLP 会收到你的 IP 地址、扩展名称和版本号，查询可能反映研究兴趣。结果仅在浏览器会话中暂存，关闭 DBLP 会停止该服务的补查并清除其缓存。已发送的请求无法撤回。详见 [DBLP 隐私政策](https://dblp.org/db/about/privacy.html)。

## 可选的 Crossref 查询

联网补查默认关闭。只有在扩展中选择「同意并开启」后，可见论文在本地未识别且有 DOI、出处被截断或为 Google 学术中的预印本时才会触发自动补查。点击「查出处」也会触发补查。扩展通过 HTTPS 把论文 DOI 或标题发送给 [Crossref](https://www.crossref.org/operations-and-sustainability/privacy/)，用于确认出版出处。论文信息可能体现你的阅读或研究兴趣。Crossref 还会收到网络请求的 IP 地址和常规技术信息。请求不附带网页来源地址或账号 Cookie。

查询标识和匹配结果保留在浏览器会话存储中，供重复查询使用。可在弹窗中关闭 Crossref，停止后续查询并清除会话缓存。已经发送的请求无法撤回，第三方的数据留存和处理以其隐私政策为准。打开来源、支持或政策链接时，目标网站按自身政策处理访问。

## 联系

如有问题，可通过 [VenueAtlas 项目反馈页](https://github.com/zhanz5/VenueAtlas/issues) 联系维护者。该页面公开可见，请勿提交私密信息、受限表格或个人浏览记录。

---

# VenueAtlas privacy policy for Microsoft Edge

Applies to Microsoft Edge Add-ons version 1.0.6. Updated December 17, 2026.

VenueAtlas reads publication titles, author and citation text, years, publication links and DOIs on supported Google Scholar, DBLP, PubMed and arXiv pages to match venues and display rankings. Popup searches run locally. No account is required. The extension does not query the browser history database, run advertising or analytics trackers, or send browsing records to the developer.

Settings and journal fields imported from CSV stay in the local extension storage of your browser profile until replaced, cleared or removed upon uninstall. The CSV is not uploaded. Use the journal import page to clear imported records. Uninstalling removes the extension’s local data and leaves the original file intact.

For preprints, VenueAtlas compares visible records and versions opened in Scholar. The cluster identifier, title hash, first author surname, year, matched venue and publication link may be cached for the current browser session.

DBLP lookup is off by default and requires separate opt-in. When a preprint on a search, author or citation page is visible in Google Scholar, VenueAtlas can send the normalized title to api.dblp.org over HTTPS. DBLP receives the extension name and version and your IP address. This may reveal research interests. Authors and dates are checked locally. Requests omit referrers and cookies. Results are cached in browser session storage. Disabling DBLP stops its lookups and clears its cache. See the [DBLP privacy policy](https://dblp.org/db/about/privacy.html).

Crossref lookup is off by default. After you expressly enable it, a visible unmatched publication with a DOI, a truncated citation or a Google Scholar preprint can trigger an automatic lookup. A manual lookup can also be requested. VenueAtlas sends the publication DOI or title to Crossref over HTTPS to identify its venue. These queries can reveal reading interests. Crossref receives the IP address and standard network metadata. Requests omit referrers and account cookies. Query identifiers and matching results are cached in browser session storage. Turning off Crossref stops further Crossref lookups and clears this cache. Requests already sent cannot be recalled. See [Crossref’s privacy policy](https://www.crossref.org/operations-and-sustainability/privacy/) for its practices. External websites opened through links have their own privacy policies.

Contact the maintainer through [GitHub Issues](https://github.com/zhanz5/VenueAtlas/issues). Reports are public. Please omit sensitive information and restricted data.
