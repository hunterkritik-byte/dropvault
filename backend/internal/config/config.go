package config

import (
	"fmt"
	"net/url"
	"os"
	"strconv"
	"strings"
)

type Config struct {
	Addr string
	DatabaseURL string
	S3Endpoint string
	S3AccessKey string
	S3SecretKey string
	S3Bucket string
	S3Region string
	S3UseSSL bool
	ClamAVAddress string
	PublicAppURL string
	AllowedOrigin string
	CookieSecure bool
	MaxFileBytes int64
}

func Load() (Config, error) {
	cfg := Config{
		Addr: env("DROPVAULT_ADDR", ":8080"),
		DatabaseURL: os.Getenv("DATABASE_URL"),
		S3Endpoint: os.Getenv("S3_ENDPOINT"),
		S3AccessKey: os.Getenv("S3_ACCESS_KEY"),
		S3SecretKey: os.Getenv("S3_SECRET_KEY"),
		S3Bucket: env("S3_BUCKET", "dropvault"),
		S3Region: env("S3_REGION", "us-east-1"),
		S3UseSSL: envBool("S3_USE_SSL", true),
		ClamAVAddress: os.Getenv("CLAMAV_ADDRESS"),
		PublicAppURL: strings.TrimRight(os.Getenv("PUBLIC_APP_URL"), "/"),
		AllowedOrigin: strings.TrimRight(os.Getenv("ALLOWED_ORIGIN"), "/"),
		CookieSecure: envBool("COOKIE_SECURE", true),
		MaxFileBytes: 100 << 20,
	}
	if cfg.DatabaseURL == "" { return Config{}, fmt.Errorf("DATABASE_URL is required") }
	if cfg.S3Endpoint == "" || cfg.S3AccessKey == "" || cfg.S3SecretKey == "" { return Config{}, fmt.Errorf("S3_ENDPOINT, S3_ACCESS_KEY and S3_SECRET_KEY are required") }
	if cfg.ClamAVAddress == "" { return Config{}, fmt.Errorf("CLAMAV_ADDRESS is required; DropVault fails closed without malware scanning") }
	if cfg.PublicAppURL == "" { return Config{}, fmt.Errorf("PUBLIC_APP_URL is required") }
	if cfg.AllowedOrigin == "" { return Config{}, fmt.Errorf("ALLOWED_ORIGIN is required") }
	u, err := url.Parse(cfg.PublicAppURL)
	if err != nil || u.Scheme == "" || u.Host == "" { return Config{}, fmt.Errorf("PUBLIC_APP_URL must be an absolute URL") }
	if _, err := url.ParseRequestURI(cfg.AllowedOrigin); err != nil { return Config{}, fmt.Errorf("ALLOWED_ORIGIN must be an absolute origin") }
	return cfg, nil
}

func env(key, fallback string) string { if value := os.Getenv(key); value != "" { return value }; return fallback }
func envBool(key string, fallback bool) bool {
	value := os.Getenv(key); if value == "" { return fallback }
	parsed, err := strconv.ParseBool(value); return err == nil && parsed
}
