# Contributing

感谢关注这个项目。提交修改前，请：

1. 在项目目录启动 `python3 -m http.server 4173`。
2. 运行 `node tests/scoring.test.js` 和 `node tests/share.test.js`。
3. 运行 `python3 tests/e2e_v03.py`，确认浏览器流程、下载和移动端没有回归。
4. 提交问题时附上复现步骤、浏览器、屏幕宽度和控制台错误；不要附带真实姓名或分享链接中的敏感信息。

代码修改应保持纯静态运行，不要引入未说明的外部服务或修改图片素材授权范围。
