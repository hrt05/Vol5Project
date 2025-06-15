# ベースとなるNode.jsイメージを指定
FROM node:20-alpine

# 作業ディレクトリを作成
WORKDIR /app

# 依存パッケージを先にインストールしてキャッシュを効かせる
COPY package*.json ./
RUN npm install

# アプリケーションのソースコードをコピー
# .dockerignoreに.nextを追加しておくと、不要なコピーを防げます
COPY ./src .

# ★★★ 変更点 ★★★
# 本番ビルドのステップは開発時には不要なので削除またはコメントアウト
# RUN npm run build

# Next.jsが使用するポートを公開
EXPOSE 3000

# ★★★ 変更点 ★★★
# アプリケーションの起動コマンドを「開発モード」に変更
CMD ["npm", "run", "dev"]