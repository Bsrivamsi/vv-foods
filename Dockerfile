# One image = React app + Spring Boot API on port 8080.
# 1) build the React app
FROM node:20-alpine AS web
WORKDIR /app/frontend
COPY frontend/package*.json ./
RUN npm ci --no-audit --no-fund || npm install --no-audit --no-fund
COPY frontend/ ./
RUN npm run build

# 2) build the Spring Boot jar (bundles ../frontend/dist into static/)
FROM maven:3.9-eclipse-temurin-17 AS api
WORKDIR /app/backend
COPY backend/pom.xml ./
RUN mvn -q -B dependency:go-offline
COPY backend/ ./
COPY --from=web /app/frontend/dist /app/frontend/dist
RUN mvn -q -B -DskipTests package

# 3) run
FROM eclipse-temurin:17-jre-alpine
WORKDIR /app
RUN addgroup -S vv && adduser -S vv -G vv && mkdir -p /app/data /app/uploads && chown -R vv:vv /app
COPY --from=api /app/backend/target/vv-foods-api-*.jar /app/app.jar
USER vv
ENV UPLOAD_DIR=/app/uploads
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=40s CMD wget -qO- http://localhost:8080/api/health || exit 1
ENTRYPOINT ["java", "-XX:MaxRAMPercentage=75", "-jar", "/app/app.jar"]
