package config

import (
	"log"
	"os"
	"strconv"

	"github.com/joho/godotenv"
)

type Config struct {
	Port           string
	MongoURI       string
	MongoDB        string
	JWTSecret      string
	JWTExpiry      int
	RefreshExpiry  int
	StoragePath    string
	MaxFileSizeMB  int64
	AllowedOrigins string
	// Email (SMTP) — leave SMTPHost empty to disable email
	SMTPHost string
	SMTPPort string
	SMTPUser string
	SMTPPass string
	SMTPFrom string
	AppURL   string
}

var App *Config

func Load() {
	_ = godotenv.Load()

	App = &Config{
		Port:           getEnv("PORT", "8080"),
		MongoURI:       getEnv("MONGO_URI", "mongodb://localhost:27017"),
		MongoDB:        getEnv("MONGO_DB", "crmsystem"),
		JWTSecret:      getEnv("JWT_SECRET", "change-this-in-production"),
		JWTExpiry:      getEnvInt("JWT_EXPIRY_MINUTES", 15),
		RefreshExpiry:  getEnvInt("REFRESH_EXPIRY_DAYS", 7),
		StoragePath:    getEnv("STORAGE_PATH", "./storage"),
		MaxFileSizeMB:  int64(getEnvInt("MAX_FILE_SIZE_MB", 100)),
		AllowedOrigins: getEnv("ALLOWED_ORIGINS", "http://localhost:5173"),
		SMTPHost:       getEnv("SMTP_HOST", ""),
		SMTPPort:       getEnv("SMTP_PORT", "587"),
		SMTPUser:       getEnv("SMTP_USER", ""),
		SMTPPass:       getEnv("SMTP_PASS", ""),
		SMTPFrom:       getEnv("SMTP_FROM", "noreply@daeryuk.kr"),
		AppURL:         getEnv("APP_URL", "http://localhost:8080"),
	}
}

func getEnv(key, fallback string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return fallback
}

func getEnvInt(key string, fallback int) int {
	if v := os.Getenv(key); v != "" {
		n, err := strconv.Atoi(v)
		if err != nil {
			log.Printf("invalid env %s=%s, using default %d", key, v, fallback)
			return fallback
		}
		return n
	}
	return fallback
}
