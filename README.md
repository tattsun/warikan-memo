# 割り勘メモ

ブラウザだけで動く割り勘アプリ。メンバーと立て替えを入れると、誰が誰にいくら払えば精算が終わるかを出す。スマホでの利用を中心に作っている。

公開先: https://tattsun.github.io/warikan-memo/ (gh-pages ブランチ)

## 使い方

1. **メンバー**: 名前を入れて追加する。
2. **立て替え**: 払った人、金額、メモ、割り勘の対象を選んで追加する。
3. **精算結果**: 誰が誰にいくら払えばよいかが出る。コピーして共有できる。

## データについて

入力したデータは、ブラウザの localStorage にだけ保存される。サーバには送られない。同じブラウザで開き直せば残り、ブラウザのサイトデータを消すと消える。端末をまたいでは共有されない。

## 開発

```
npm ci
npm run dev    # 開発サーバー(base が /warikan-memo/ なので http://localhost:5173/warikan-memo/)
npm test       # テスト(Vitest)
npm run build  # 型チェックとビルド(dist/)
```

Vite + TypeScript + Vitest。
