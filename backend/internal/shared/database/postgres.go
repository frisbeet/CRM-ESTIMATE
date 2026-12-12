package database

import (
	"context"
	"embed"
	"fmt"
	"io/fs"
	"log"
	"net/url"
	"os/exec"
	"sort"
	"strings"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
)

//go:embed migrations/*.sql
var migrationsFS embed.FS

// EnsureDockerPostgres проверяет, запущен ли контейнер postgres_db, и запускает/создаёт его при необходимости
func EnsureDockerPostgres() error {
	out, err := exec.Command("docker", "ps", "-q", "-f", "name=^/postgres_db$").Output()
	if err == nil && len(strings.TrimSpace(string(out))) > 0 {
		return nil
	}

	log.Println("🐳 Контейнер postgres_db не запущен. Запускаем...")

	allOut, err := exec.Command("docker", "ps", "-aq", "-f", "name=^/postgres_db$").Output()
	if err == nil && len(strings.TrimSpace(string(allOut))) > 0 {
		if err := exec.Command("docker", "start", "postgres_db").Run(); err != nil {
			return fmt.Errorf("не удалось запустить контейнер postgres_db: %w", err)
		}
		log.Println("✅ Существующий контейнер postgres_db запущен")
		return nil
	}

	log.Println("📦 Создаём новый контейнер postgres_db...")
	cmd := exec.Command(
		"docker", "run", "-d",
		"--name", "postgres_db",
		"-e", "POSTGRES_USER=postgres",
		"-e", "POSTGRES_PASSWORD=postgres",
		"-e", "POSTGRES_DB=yourapp",
		"-p", "5432:5432",
		"postgres:16",
	)
	if out, err := cmd.CombinedOutput(); err != nil {
		return fmt.Errorf("ошибка создания контейнера: %v (%s)", err, string(out))
	}

	log.Println("✅ Контейнер postgres_db создан и запущен")
	return nil
}

func NewPostgresPool(databaseURL string) (*pgxpool.Pool, error) {
	if err := EnsureDockerPostgres(); err != nil {
		log.Printf("⚠️ Docker предупреждение: %v (пробуем подключиться напрямую)", err)
	}

	parsedURL, err := url.Parse(databaseURL)
	if err != nil {
		return nil, fmt.Errorf("unable to parse database url: %w", err)
	}
	targetDB := strings.TrimPrefix(parsedURL.Path, "/")
	if targetDB == "" {
		targetDB = "yourapp"
	}

	adminURL := *parsedURL
	adminURL.Path = "/postgres"

	var adminPool *pgxpool.Pool
	for i := 0; i < 15; i++ {
		ctx, cancel := context.WithTimeout(context.Background(), 2*time.Second)
		adminPool, err = pgxpool.New(ctx, adminURL.String())
		if err == nil {
			err = adminPool.Ping(ctx)
		}
		cancel()

		if err == nil {
			break
		}
		if adminPool != nil {
			adminPool.Close()
		}
		time.Sleep(1 * time.Second)
	}
	if err != nil {
		return nil, fmt.Errorf("PostgreSQL не отвечает: %w", err)
	}

	ctxSetup, cancelSetup := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancelSetup()

	var exists bool
	err = adminPool.QueryRow(ctxSetup, "SELECT EXISTS(SELECT 1 FROM pg_database WHERE datname = $1)", targetDB).Scan(&exists)
	if err != nil {
		adminPool.Close()
		return nil, fmt.Errorf("ошибка проверки существования БД: %w", err)
	}

	if !exists {
		log.Printf("🛠 База данных '%s' не найдена. Создаём...", targetDB)
		_, err = adminPool.Exec(ctxSetup, fmt.Sprintf(`CREATE DATABASE "%s"`, targetDB))
		if err != nil {
			adminPool.Close()
			return nil, fmt.Errorf("ошибка создания БД '%s': %w", targetDB, err)
		}
		log.Printf("✅ База данных '%s' создана", targetDB)
	}
	adminPool.Close()

	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	config, err := pgxpool.ParseConfig(databaseURL)
	if err != nil {
		return nil, fmt.Errorf("unable to parse database url: %w", err)
	}

	config.MaxConns = 10
	config.MinConns = 2
	config.MaxConnLifetime = time.Hour
	config.MaxConnIdleTime = 30 * time.Minute

	pool, err := pgxpool.NewWithConfig(ctx, config)
	if err != nil {
		return nil, fmt.Errorf("unable to create connection pool: %w", err)
	}

	if err := pool.Ping(ctx); err != nil {
		return nil, fmt.Errorf("unable to ping database: %w", err)
	}

	if err := runMigrations(ctx, pool); err != nil {
		pool.Close()
		return nil, fmt.Errorf("ошибка инициализации таблиц: %w", err)
	}

	return pool, nil
}

func runMigrations(ctx context.Context, pool *pgxpool.Pool) error {
	_, err := pool.Exec(ctx, `
		CREATE TABLE IF NOT EXISTS schema_migrations (
			version TEXT PRIMARY KEY,
			applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
		)
	`)
	if err != nil {
		return fmt.Errorf("failed to create schema_migrations table: %w", err)
	}

	entries, err := fs.ReadDir(migrationsFS, "migrations")
	if err != nil {
		return fmt.Errorf("failed to read embedded migrations: %w", err)
	}

	var files []string
	for _, e := range entries {
		if !e.IsDir() && strings.HasSuffix(e.Name(), ".sql") {
			files = append(files, e.Name())
		}
	}
	sort.Strings(files)

	for _, fileName := range files {
		var alreadyApplied bool
		err := pool.QueryRow(ctx,
			`SELECT EXISTS(SELECT 1 FROM schema_migrations WHERE version = $1)`,
			fileName,
		).Scan(&alreadyApplied)
		if err != nil {
			return err
		}
		if alreadyApplied {
			continue
		}

		sqlBytes, err := migrationsFS.ReadFile("migrations/" + fileName)
		if err != nil {
			return err
		}

		tx, err := pool.Begin(ctx)
		if err != nil {
			return err
		}

		if _, err := tx.Exec(ctx, string(sqlBytes)); err != nil {
			_ = tx.Rollback(ctx)
			return fmt.Errorf("migration %s failed: %w", fileName, err)
		}

		if _, err := tx.Exec(ctx, `INSERT INTO schema_migrations (version) VALUES ($1)`, fileName); err != nil {
			_ = tx.Rollback(ctx)
			return err
		}

		if err := tx.Commit(ctx); err != nil {
			return err
		}
		log.Printf("📦 Применена миграция БД: %s", fileName)
	}

	log.Println("✅ База данных и миграции актуальны")
	return nil
}
