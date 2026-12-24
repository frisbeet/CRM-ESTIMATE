package http

import (
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"net/http"
	"os"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/myuser/app/internal/projects/domain"
	"golang.org/x/crypto/bcrypt"
)

func authSecret() []byte {
	sec := os.Getenv("JWT_SECRET")
	if sec == "" {
		sec = "crm-estimate-secret-key-2026"
	}
	return []byte(sec)
}

type tokenClaims struct {
	UserID string `json:"uid"`
	Role   string `json:"role"`
	Exp    int64  `json:"exp"`
}

func signUserToken(u *domain.User) (string, error) {
	claims := tokenClaims{
		UserID: u.ID.String(),
		Role:   u.Role,
		Exp:    time.Now().Add(30 * 24 * time.Hour).Unix(),
	}
	raw, err := json.Marshal(claims)
	if err != nil {
		return "", err
	}
	payload := base64.RawURLEncoding.EncodeToString(raw)
	mac := hmac.New(sha256.New, authSecret())
	mac.Write([]byte(payload))
	sig := base64.RawURLEncoding.EncodeToString(mac.Sum(nil))
	return payload + "." + sig, nil
}

func parseUserToken(tokenStr string) (*tokenClaims, bool) {
	parts := strings.Split(tokenStr, ".")
	if len(parts) != 2 {
		return nil, false
	}
	mac := hmac.New(sha256.New, authSecret())
	mac.Write([]byte(parts[0]))
	expectedSig := base64.RawURLEncoding.EncodeToString(mac.Sum(nil))
	if !hmac.Equal([]byte(parts[1]), []byte(expectedSig)) {
		return nil, false
	}
	raw, err := base64.RawURLEncoding.DecodeString(parts[0])
	if err != nil {
		return nil, false
	}
	var claims tokenClaims
	if err := json.Unmarshal(raw, &claims); err != nil {
		return nil, false
	}
	if claims.Exp < time.Now().Unix() {
		return nil, false
	}
	return &claims, true
}

func (h *ProjectHandler) currentUserFromRequest(c *gin.Context) (*domain.User, bool) {
	authHeader := c.GetHeader("Authorization")
	token := strings.TrimSpace(strings.TrimPrefix(authHeader, "Bearer"))
	if token == "" {
		token = c.Query("token")
	}
	claims, ok := parseUserToken(token)
	if !ok {
		return nil, false
	}
	uid, err := uuid.Parse(claims.UserID)
	if err != nil {
		return nil, false
	}
	u, err := h.repo.GetUserByID(c.Request.Context(), uid)
	if err != nil || !u.IsActive {
		return nil, false
	}
	return u, true
}

// InitDefaultAdmin создаёт учётную запись admin / admin123 при пустой таблице users
func (h *ProjectHandler) InitDefaultAdmin(ctx context.Context) error {
	hash, err := bcrypt.GenerateFromPassword([]byte("admin123"), bcrypt.DefaultCost)
	if err != nil {
		return err
	}
	return h.repo.EnsureDefaultAdmin(ctx, string(hash))
}

func (h *ProjectHandler) Login(c *gin.Context) {
	_ = h.InitDefaultAdmin(c.Request.Context())

	var req struct {
		Login    string `json:"login"`
		Password string `json:"password"`
	}
	if err := c.ShouldBindJSON(&req); err != nil || strings.TrimSpace(req.Login) == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Введите логин и пароль"})
		return
	}

	u, err := h.repo.GetUserByLogin(c.Request.Context(), req.Login)
	if err != nil || !u.IsActive {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Неверный логин или учётная запись отключена"})
		return
	}

	if err := bcrypt.CompareHashAndPassword([]byte(u.PasswordHash), []byte(req.Password)); err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Неверный пароль"})
		return
	}

	token, err := signUserToken(u)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to create token"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"token": token,
		"user":  u,
	})
}

func (h *ProjectHandler) GetMe(c *gin.Context) {
	u, ok := h.currentUserFromRequest(c)
	if !ok {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "unauthorized"})
		return
	}
	c.JSON(http.StatusOK, u)
}

func (h *ProjectHandler) ListUsers(c *gin.Context) {
	users, err := h.repo.ListUsers(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	if users == nil {
		users = []*domain.User{}
	}
	c.JSON(http.StatusOK, users)
}

func (h *ProjectHandler) CreateUser(c *gin.Context) {
	var req struct {
		FullName string `json:"full_name"`
		Login    string `json:"login"`
		Phone    string `json:"phone"`
		Role     string `json:"role"`
		Password string `json:"password"`
	}
	if err := c.ShouldBindJSON(&req); err != nil || strings.TrimSpace(req.FullName) == "" ||
		strings.TrimSpace(req.Login) == "" || len(req.Password) < 4 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Заполните ФИО, логин и пароль (минимум 4 символа)"})
		return
	}

	hash, err := bcrypt.GenerateFromPassword([]byte(req.Password), bcrypt.DefaultCost)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "password hash error"})
		return
	}

	role := strings.TrimSpace(req.Role)
	if role == "" {
		role = "manager"
	}

	u := &domain.User{
		ID:           uuid.New(),
		FullName:     strings.TrimSpace(req.FullName),
		Login:        strings.TrimSpace(req.Login),
		Phone:        strings.TrimSpace(req.Phone),
		Role:         role,
		PasswordHash: string(hash),
		IsActive:     true,
		CreatedAt:    time.Now().UTC(),
	}

	if err := h.repo.CreateUser(c.Request.Context(), u); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Логин уже занят или ошибка сохранения"})
		return
	}
	c.JSON(http.StatusCreated, u)
}

func (h *ProjectHandler) UpdateUser(c *gin.Context) {
	id, ok := parseUUID(c, "id", "invalid user id")
	if !ok {
		return
	}
	var req struct {
		FullName string `json:"full_name"`
		Login    string `json:"login"`
		Phone    string `json:"phone"`
		Role     string `json:"role"`
		IsActive bool   `json:"is_active"`
		Password string `json:"password"`
	}
	if err := c.ShouldBindJSON(&req); err != nil || strings.TrimSpace(req.FullName) == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "ФИО обязательно"})
		return
	}

	u := &domain.User{
		ID:       id,
		FullName: strings.TrimSpace(req.FullName),
		Login:    strings.TrimSpace(req.Login),
		Phone:    strings.TrimSpace(req.Phone),
		Role:     strings.TrimSpace(req.Role),
		IsActive: req.IsActive,
	}

	if strings.TrimSpace(req.Password) != "" {
		hash, err := bcrypt.GenerateFromPassword([]byte(req.Password), bcrypt.DefaultCost)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "password hash error"})
			return
		}
		u.PasswordHash = string(hash)
	}

	if err := h.repo.UpdateUser(c.Request.Context(), u); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusOK, u)
}

func (h *ProjectHandler) ListMyTasks(c *gin.Context) {
	u, ok := h.currentUserFromRequest(c)
	if !ok {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "unauthorized"})
		return
	}
	list, err := h.repo.ListMyTasks(c.Request.Context(), u.ID, u.FullName)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	if list == nil {
		list = []*domain.MyTaskItem{}
	}
	c.JSON(http.StatusOK, list)
}

func (h *ProjectHandler) DeleteUser(c *gin.Context) {
	id, ok := parseUUID(c, "id", "invalid user id")
	if !ok {
		return
	}
	if err := h.repo.DeleteUser(c.Request.Context(), id); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"ok": true})
}


