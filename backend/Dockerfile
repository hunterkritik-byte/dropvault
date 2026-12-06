FROM golang:1.24-alpine AS build
WORKDIR /src
COPY go.mod ./
RUN go mod download
COPY backend ./backend
RUN CGO_ENABLED=0 GOOS=linux go build -trimpath -ldflags="-s -w" -o /out/dropvault-api ./backend/cmd/api

FROM gcr.io/distroless/static-debian12:nonroot
WORKDIR /
COPY --from=build /out/dropvault-api /dropvault-api
EXPOSE 8080
USER nonroot:nonroot
ENTRYPOINT ["/dropvault-api"]
