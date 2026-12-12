package config

import (
	"log"
	"os"
)

type Config struct {
	DBUrl string
	Port  string
}

func Load() *Config {
	cfg := &Config{
		DBUrl: getEnv("DB_URL", "postgres://postgres:postgres@localhost:5432/yourapp?sslmode=disable"),
		Port:  getEnv("PORT", "8080"),
	}

	if cfg.DBUrl == "" {
		log.Fatal("DB_URL is not set")
	}

	return cfg
}

func getEnv(key string, fallback string) string {
	val := os.Getenv(key)
	if val == "" {
		return fallback
	}
	return val
}
