# 更新後に残る監査結果

79件の検出は同じメジャー系列の更新で1件（High）まで減った。Critical・Moderate・Lowは0件。監査の終了コードは1であり、監査全体の成功とは扱わない。監査のignoreや基準緩和は追加していない。

残るのは[deepmerge-tsの循環参照によるスタック枯渇](https://github.com/advisories/GHSA-ggr8-5vv4-36mx)。7.1.5が対象で、修正版は8.0.0以上。今回承認された同じメジャー系列の範囲では解消しないため、強制overrideは行わない。

経路はPrisma6.19.3→@prisma/config6.19.3→deepmerge-ts7.1.5。Prisma Clientのpeer関係を経由した表示もあるが、異なる脆弱性2件とは数えない。インストール済みconfigのdist/index.jsでは、loadConfigTsOrJsがローカルのPrisma設定を読み込む際に、c12へdeepmergeをmergerとして渡す。これはAPIのリクエスト本文を直接deepmergeする経路とは異なる。

公開advisoryでは、同じ位置に自己参照を持つobject graphが条件であり、通常のJSONだけでは成立しないと説明されている。現行のアプリでdeepmergeを直接呼ぶ箇所や、利用者がPrismaのJavaScript設定を提供する機能は検索では見つからなかった。これは限定した静的調査であり、実行時の完全な非到達証明ではない。依存はimageへ同梱されるため、単に開発用の問題として除外しない。

公開前の次の判断は、Prisma上流での修正取り込み確認、運用CLIを長時間稼働するAPI imageから分離する案、または8系の互換性を確認して別計画で更新する案の比較とする。今回は業務処理・DB schemaを変えず、残件を記録したまま公開を保留する。
