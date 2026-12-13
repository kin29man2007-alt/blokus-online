# Blokus Online (4人対戦Webアプリ)

スマートフォンのブラウザで動く、Firebase Firestore同期型の4人対戦プロトタイプです。

## スマホだけで公開する場合

同梱の `スマホだけで公開する手順.md` を参照してください。GitHub Pagesで静的ファイルを公開し、Firebase Authentication / Firestoreをバックエンドとして利用する手順です。

## Firebase設定

- Authentication の「匿名」プロバイダを有効にします。
- Firestore Database を作成します。
- Firebase Authenticationの「承認済みドメイン」に、公開先のGitHub Pagesドメイン（`ユーザー名.github.io`）を追加します。
- Firebase Web SDK設定は `app.js` に反映済みです。

## 現在の実装範囲

- 20×20盤面、4色、21種類のピース、回転・反転
- 角接触・辺接触判定、手番同期、ルーム参加、得点集計
- 6桁ルーム番号、匿名Firebase認証

## セキュリティ上の注意

これは友人同士の試用向けプロトタイプです。Firestoreルールは未認証アクセスを拒否し、ルーム作成者・参加者のUIDを確認しますが、参加者によるゲーム状態の不正な書き換えを完全に防ぐサーバー側の手番・配置検証は未実装です。一般公開や賞金等を伴う用途には使用しないでください。Firebase利用量が無料枠を超えると料金が発生する場合があります。　　

