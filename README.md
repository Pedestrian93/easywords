# 佳词 · JiaWords

一个本地优先的网页/PWA 背单词工具。它使用整本书的虚拟长列表，不需要翻页；滚动位置就是当天的阅读进度。

## 当前功能

- 22 个词库：COCA 1K–15K、CET-4、CET-6、IELTS、TOEFL、GRE、AWL、AVL
- 共享 18,665 条唯一词条，考试词库复用同一条音标和释义，避免重复打包
- 词库与学习计划分离；同一本词库可以建立多个独立计划
- 学习计划支持切换、新建、选择词库和删除
- 默认阅读模式：释义常显
- 自测模式：点击单词行显示释义
- 虚拟长列表：词库再长也只渲染可视区域附近的单词
- 自动记录滚动位置，退出或刷新后回到上次位置
- 按天记录最后阅读位置，可查看近 7 天阅读进度
- 每个学习计划单独设置每日目标词数，并显示预计多少天背完
- 首页和学习页会实时显示当前词汇书的今日进度圆环
- 超过每日目标不会中断，也不会截断学习记录
- 标为“熟悉”的词会从后续轮次排除
- 可以彻底删除单词；删除后不会进入列表、后续轮次或词库详情
- 浏览器本地自动保存，并支持完整 JSON 备份导出/恢复
- 可安装为 PWA，生产构建会缓存静态资源以支持离线打开

## 本地运行

```bash
npm install
npm run dev
```

打开终端输出的本地地址。生产构建：

```bash
npm run build
npm run preview
```

## 数据保存

所有数据保存在当前浏览器的 `localStorage`，键名为：

```text
shici.vocabulary.data.v5
```

设置页的“导出完整备份”会下载一个 JSON 文件，包含：

- 当前词库
- 每个词的状态（未掌握 / 熟悉 / 删除）
- 当前轮次与乱序队列
- 当前滚动位置和每日阅读记录
- 学习设置
- 彻底删除的单词列表

导入备份会先校验版本，然后覆盖当前浏览器数据。

## 目录

```text
src/
  components/       页面与交互组件
  data/books.json   共享词条目录 + COCA/考试/学术词库引用
  lib/study.ts      轮次、长列表顺序、滚动进度、持久化和备份逻辑
  types.ts          数据模型
scripts/
  generate_coca_vocab.py   从本地词表快照生成 COCA 分级数据
  smoke-test.mjs           浏览器核心流程冒烟测试
```

重新生成 COCA 分级词表：

```bash
python3 scripts/generate_coca_vocab.py
```

生成脚本需要本地 `data/sources/` 中的 Collins/ECDICT 词典快照和 COCA
词频快照。COCA 原始快照没有明确再分发许可，因此不随仓库发布。

## 词库来源与许可

演示词表来自开源项目 [cd155/collins-vocabulary](https://github.com/cd155/collins-vocabulary)，采用 MIT License。该项目根据 Collins 星级组织词汇，并提供音标和中文释义；底层词典数据来自 [skywind3000/ECDICT](https://github.com/skywind3000/ECDICT)，同样采用 MIT License。

完整许可文本见 [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md)。

当前是交互演示版，词义保留了机械词典生成的痕迹。正式发布前建议替换成自行审核的完整词库，并继续保留来源署名。
