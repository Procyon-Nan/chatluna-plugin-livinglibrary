# LivingLibrary

LivingSystem 的 ChatLuna v2 知识库插件。当前版本提供 Cordis 插件入口，加载时输出 `LivingLibrary 已加载`。知识录入和查询功能待开发。

在 ChatLuna 模板的 `external/livinglibrary/` 下开发，使用 Node.js 24+ 和 Yarn 4。在模板根目录运行：

```sh
yarn install
yarn workspace chatluna-plugin-livinglibrary build
```

在宿主的「扩展」分组中按包名 `chatluna-plugin-livinglibrary` 加载。插件在 WebUI 服务就绪后注册客户端入口，目前只提供中英文标题。

以下命令在插件目录运行：

| 命令 | 用途 |
| --- | --- |
| `yarn dev` | 监听前端源码，重新生成 WebUI 包；模板运行 `yarn start` 并启用插件时，通知已打开的 WebUI 重载。 |
| `yarn dev:server` | 监听服务端源码并编译到 `lib/`。 |
| `yarn build` | 编译服务端、检查前端类型并生成 `dist/client.js`。 |
| `yarn clean` | 清理服务端、前端构建产物和 TypeScript 增量记录。 |
| `yarn test` | 构建后验证插件生命周期和 WebUI 入口。 |
| `npm pack --dry-run` | 查看当前构建产物的 npm 打包清单。 |
| `npm run pub` | 清理旧产物、重新构建，并把 `package.json` 中的版本发布到 npm 公共仓库。 |
