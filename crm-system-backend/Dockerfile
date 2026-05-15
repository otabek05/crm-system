FROM golang:1.23-alpine AS builder
WORKDIR /app
COPY go.mod go.sum ./
RUN go mod download
COPY . .
RUN go build -o server ./cmd/server

FROM alpine:3.20
WORKDIR /app
COPY --from=builder /app/server .
RUN mkdir -p storage/uploads/images storage/uploads/videos storage/uploads/pdfs storage/uploads/excel storage/uploads/documents storage/thumbnails
EXPOSE 8080
CMD ["./server"]
