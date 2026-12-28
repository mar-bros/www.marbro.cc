# www.marbro.cc

首页，纯静态，没有构建步骤。GitHub Pages 直接发布 `main` 分支的根目录：**推送到 `main` 就是上线**。

- `index.html` 英文，`zh/index.html` 中文。两页结构相同，改一页要同步改另一页。
- 英文页会把浏览器语言是中文的访客转到 `/zh/`；点过语言切换的，以访客的选择为准（存在浏览器的 `localStorage`）。
- `404.html` 是不存在的地址看到的页面，GitHub Pages 按这个文件名自动用。中英文在同一个文件里，靠脚本切换。
- `sky.js` 是首屏的夜空动画；水平线高度从 `styles.css` 的 `--hz` 读。
- `img/` 里的手机界面分浅色和深色，跟随系统切换。
- `img/share-en.jpg`、`img/share-zh.jpg` 是发链接时的预览图（1200×630），画面和首屏一致；首屏的标题、标志改了要重做。
- `robots.txt`、`sitemap.xml`、`llms.txt` 给搜索引擎和 AI 看；加页面或改产品介绍时一起改。

本地预览：

```bash
python3 -m http.server 18200 --bind 127.0.0.1
```
