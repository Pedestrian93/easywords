# 词汇数据库调研

## 结论

首选数据源：**cd155/collins-vocabulary**

- 地址：https://github.com/cd155/collins-vocabulary
- 许可证：MIT
- 原始文件：`data/sources/collins.csv`
- 体积：约 1.1 MB，13,633 个词
- SHA-256：`270cdcd5e69fe3eac557eee1f7fe80e03024420c16e62d0fb5187d8f6759dfba`

该文件已经同时包含：

- 单词
- 1–5 星词频等级
- 音标
- 中文释义
- 考试标签
- BNC 词频排名
- 当代语料词频排名

底层词典数据来自 MIT 许可的 ECDICT：
https://github.com/skywind3000/ECDICT

## 字段

```text
word,stars,phonetic,translation,tags,bnc,frq
```

`tags` 是空格分隔的考试标签：

| 标签 | 含义 |
|---|---|
| `zk` | 中考 |
| `gk` | 高考 |
| `cet4` | 四级 |
| `cet6` | 六级 |
| `ky` | 考研 |
| `toefl` | 托福 |
| `ielts` | 雅思 |
| `gre` | GRE |

## 当前数据统计

考试标签数量（并非互斥，一个词可以有多个标签）：

| 词库 | 词数 |
|---|---:|
| CET4 | 3,624 |
| CET6 | 4,859 |
| IELTS | 4,284 |
| TOEFL | 5,060 |

词频等级：

| 星级 | 词数 |
|---|---:|
| 5 星 | 630 |
| 4 星 | 1,009 |
| 3 星 | 1,418 |
| 2 星 | 3,036 |
| 1 星 | 7,540 |

字段完整度：

- 中文释义：13,633 / 13,633
- 音标：12,862 / 13,633
- BNC 或当代词频：12,407 / 13,633

## 需要明确的限制

这些标签表示词典收录或考试适用范围，不等于官方考试大纲。CET4、CET6、IELTS、TOEFL 词表会大量重叠，不能把各标签数量直接相加当作总词数。

## 当前采用的 COCA 分级

应用现在已经改为 15 个 COCA 词频台阶：

- COCA 1K：第 1–1,000 词
- COCA 2K：第 1,001–2,000 词
- 依此类推
- COCA 15K：第 14,001–15,000 词

本地源文件：

- `data/sources/COCA_20000.txt`
  - SHA-256：`30e238cc345ca5f3ebb17c078c96c521f54dc8ea64f41fdfdadab3b404b4bbb6`
- `data/sources/COCA_with_translation.txt`
  - SHA-256：`e81077b0bcbc08804244b21b18335783b39809150620e662d5faec49a85e9642`
- `data/sources/collins.csv`
- `data/sources/en_US.txt`
  - 美式 IPA，来源：https://github.com/open-dict-data/ipa-dict
  - MIT License
  - SHA-256：`2af6f154a5c363275f052d1f85acedef38ed185ca9745aa4314be77f6b70de67`

生成规则：

1. COCA 原表按首次出现去除大小写重复词。
2. 去重后严格按顺序每 1,000 个词切一段，共 15 段。
3. 音标只使用 `ipa-dict` 的 `en_US` 美式 IPA。
   `en_US` 为 CMUdict 派生的 General American 标注。为贴近学习词典，
   构建时执行以下显示规范化：
   - `ɹ → r`
   - `ɝ → ɜr`
   - `ɚ → ər`
   - `ɫ → l`
   - `ɡ → g`
   - 单音节词移除多余重音符号
4. 释义优先从 MIT 许可的 Collins/ECDICT 表匹配。
5. COCA 补充表用于补足 Collins 未覆盖的释义。
6. 仍有 47 个词缺少可靠中文释义，暂时标记为“释义待补充”。
7. 有 360 个词在美式 IPA 表中没有匹配，界面显示“—”，不使用英式或其他地区音标兜底。

注意：`mahavivo/english-wordlists` 没有声明明确许可证。当前 COCA 排序文件仅作为开发阶段的数据快照；如果公开分发或商业化，应替换为确认许可的 COCA 数据或取得授权。

## 场景词库

当前应用共提供 22 个词库：

| 词库 | 词数 | 来源 |
|---|---:|---|
| COCA 1K–15K | 15 × 1,000 | COCA 20K 排序 |
| CET-4 | 3,624 | Collins/ECDICT 考试标签 |
| CET-6 | 4,859 | Collins/ECDICT 考试标签 |
| IELTS | 4,284 | Collins/ECDICT 考试标签 |
| TOEFL | 5,060 | Collins/ECDICT 考试标签 |
| GRE | 4,143 | Collins/ECDICT 考试标签 |
| AWL | 570 | Academic Word List / Simple Wiktionary |
| AVL | 6,793 | Academic Vocabulary List 开放词形 |

所有词库共享同一个词条目录，不重复保存释义、音标和考试标签。当前唯一词条数为 18,665，生产构建主文件约 3.9 MB，gzip 后约 1.1 MB；PWA 预缓存总量约 3.9 MB。

AWL 词目来源：
https://simple.wiktionary.org/wiki/Wiktionary:Academic_word_list

AVL 词形来源：
https://github.com/lpmi-13/avl-api

## 其他候选

### ECDICT

- MIT
- 字段非常完整，包含考试标签、词频、音标、释义、词形变化等
- 完整 CSV 约 66 MB，适合在构建阶段抽取，不适合直接塞进 PWA 首包

### RealKai42/qwerty-learner 词典

- 考试词书较丰富，包含 CET4、CET6、IELTS、TOEFL
- 每个词有美音/英音音标、中文释义
- 仓库采用 GPL-3.0
- 部分词书可能对应第三方出版物，需要逐项确认数据权利
- 抽样数量：CET4 2,607、CET6 2,345、IELTS 3,575、TOEFL 4,264
- 除非整个项目接受 GPL-3.0，否则不建议直接复制其词典文件

### mahavivo/english-wordlists

- 提供 CET4、CET6、TOEFL、COCA 等文本词表
- 仓库未声明明确许可证
- 适合调研和比对，不建议直接随项目分发

## 建议的数据构建方式

1. 以 `collins.csv` 为统一主表。
2. 构建时分别生成 CET4、CET6、IELTS、TOEFL 和 5→1 星词频词库。
3. 同一个单词只保存一份释义和音标，词库只保存筛选后的 ID。
4. 使用 `bnc`、`frq` 和星级做词频排序。
5. 缺少美音录音时使用本地 TTS，不要为全量词库预先打包录音。
