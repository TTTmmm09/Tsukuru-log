# つくるログ

制作の期限・工程・進捗を管理するPWAです。

## v6 更新内容
- 制作内容の補足文は初期状態で非表示。設定から表示を切り替え可能
- 日付パネルの見出しを「○月○日までの作業」に変更
- 月別一覧の見出しを「○月の制作」に変更
- 設定に「工程テンプレート」タブを追加。ジャンル別の工程名と作業時間を編集可能
- 制作編集画面を追加。制作名・期限・ジャンル・補足条件を編集可能
- テーマカラーに自由な色指定ができる「カスタム」を追加

テンプレート変更は今後新規作成する制作に適用されます。既存の制作の工程は保持されます。

## データ
タスクや設定はブラウザの localStorage (`tsukuru-log-v2`) に保存されます。既存データとの互換性を維持しています。


## v7 update
- Daily reminder time and notification permission settings (notification check runs while the app is open; background delivery requires a Web Push server).
- Custom theme supports main and sub colors.
- Fixed template editor tab and added custom workflow templates.
- Removed Graphic/Design and Web/App templates; game template remains.


### v8（2026-12-07）
- iPhoneの設定画面で工程テンプレートの見出しがつぶれて押しにくい問題を修正。
- テンプレート見出しの高さ・文字位置・タップ領域を明示し、テンプレート一覧のスクロールを改善。
