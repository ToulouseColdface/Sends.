FROM node:22-slim

WORKDIR /app

# 使用国内友好的时区与生产环境配置
ENV NODE_ENV=production \
    TZ=Asia/Shanghai \
    PORT=3000 \
    DATA_DIR=/app/data

# 先拷贝依赖清单以充分利用 Docker 分层缓存
COPY package.json package-lock.json* ./

# sql.js 为纯 JS/WASM 版 SQLite，无需编译 C++ 扩展，在 Debian amd64/arm64 均零报错
RUN npm install --omit=dev && npm cache clean --force

# 拷贝后端代码与前端静态文件
COPY server ./server
COPY public ./public

# 创建持久化数据目录
RUN mkdir -p /app/data

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "server/index.js"]
