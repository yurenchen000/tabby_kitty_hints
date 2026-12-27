# 001 - 插件打包、发现机制与构建坑

## Tabby 插件的发现条件

- 包名以 `tabby-` 开头（`package.json:2` `tabby-kitty-hints`）
- `keywords` 含 `tabby-plugin`（`package.json:5-7`）
- `main` 指向 `dist/index.js`，默认导出一个 Angular NgModule（`src/index.ts:19`）
- 安装位置：`<userData>/plugins/node_modules/<包名>/`；Tabby 启动时通过
  `nodeModule.globalPaths` / NODE_PATH 扫描该目录

## 运行时依赖必须是 externals

`tabby-core`、`tabby-terminal`、`@angular/*`、`rxjs`、`@xterm/*` 在 Tabby 进程里
已由宿主提供（cachedBuiltinModules），打包进去会导致双实例与 Angular 注入失败。
`webpack.config.js:41-49` 把它们全部列为 externals，另加 `fs`、`ngx-toastr`、
`@ng-bootstrap`。产物为 UMD、不压缩（`webpack.config.js:16,10`）。

## CSS 以字符串导入

覆盖层样式需要在运行时注入 `<style>`（`overlay.ts:249-257` `injectStyles()`）。
Terminator 版用的 `@tabby-gang/to-string-loader` 不在公共 npm 上，改用
css-loader 的 `exportType: 'string'`（`webpack.config.js:32-38`），配合
`src/declarations.d.ts` 的 `declare module 'overlay.css'` 让 TS 接受导入。

## 遇到的坑

- **tabby-core 只有 nightly**：公共 npm 上 `tabby-core@^1.0.220` 报 ETARGET，
  仅发布过 prerelease；devDependency 精确锁定 `1.0.231-nightly.0` 仅作类型来源
- **@types/node v26 语法过新**：tabby 类型里 `/// <reference types="node" />`
  会传递拉入新版 @types/node，TS 4.9 解析报错；用
  `package.json:19-21` 的 `overrides` 钉到 18.19.68，并在 tsconfig 设 `"types": []`
- **网络**：GitHub HTTPS 易超时；npm 走 `registry.npmmirror.com` 可直连，
  代理 `socks5h://localhost:9909` 作备选；GitHub 仓库可改 ssh URL 克隆
- **机器无 node/npm**：使用便携版 Node v20.18.1（`D:\_dat\tools\nodejs\`），
  每次 shell 需手动加 PATH

## 构建与安装

- `npx webpack` → `dist/index.js`（+ source map）
- 开发期把 `dist/` 拷到目标 profile 的 `plugins/node_modules/tabby-kitty-hints/dist/`，
  重启 Tabby 生效（插件在启动时加载，热更新不可用）
