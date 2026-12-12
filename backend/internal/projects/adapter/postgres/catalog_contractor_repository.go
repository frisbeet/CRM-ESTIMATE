package postgres

import (
	"context"
	"encoding/json"
	"math"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/myuser/app/internal/projects/domain"
)

func (r *PostgresProjectRepository) ListCatalogItems(ctx context.Context, search string) ([]*domain.CatalogItem, error) {
	query := `
		SELECT id, type, description, unit, cost_unit_price, unit_price, children, created_at
		FROM catalog_items
		WHERE ($1 = '' OR description ILIKE '%' || $1 || '%')
		ORDER BY created_at DESC
	`
	rows, err := r.pool.Query(ctx, query, strings.TrimSpace(search))
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var list []*domain.CatalogItem
	for rows.Next() {
		var c domain.CatalogItem
		var childrenRaw []byte
		if err := rows.Scan(
			&c.ID, &c.Type, &c.Description, &c.Unit,
			&c.CostUnitPrice, &c.UnitPrice, &childrenRaw, &c.CreatedAt,
		); err != nil {
			return nil, err
		}
		_ = json.Unmarshal(childrenRaw, &c.Children)
		if c.Children == nil {
			c.Children = []domain.CatalogChild{}
		}
		list = append(list, &c)
	}
	return list, nil
}

func (r *PostgresProjectRepository) SaveItemToCatalog(ctx context.Context, itemID uuid.UUID) (*domain.CatalogItem, error) {
	var root domain.Item
	err := r.pool.QueryRow(ctx, `
		SELECT id, parent_id, type, description, quantity, unit, cost_unit_price, unit_price
		FROM items WHERE id = $1
	`, itemID).Scan(
		&root.ID, &root.ParentID, &root.Type, &root.Description,
		&root.Quantity, &root.Unit, &root.CostUnitPrice, &root.UnitPrice,
	)
	if err != nil {
		return nil, err
	}

	cat := &domain.CatalogItem{
		ID:            uuid.New(),
		Type:          root.Type,
		Description:   root.Description,
		Unit:          root.Unit,
		CostUnitPrice: root.CostUnitPrice,
		UnitPrice:     root.UnitPrice,
		Children:      []domain.CatalogChild{},
		CreatedAt:     time.Now().UTC(),
	}

	if root.ParentID == nil {
		cat.Type = "Работа"
		rows, err := r.pool.Query(ctx, `
			SELECT type, description, quantity, unit, cost_unit_price, unit_price
			FROM items WHERE parent_id = $1 ORDER BY position ASC, id ASC
		`, itemID)
		if err != nil {
			return nil, err
		}
		defer rows.Close()

		baseQty := root.Quantity
		if baseQty <= 0 {
			baseQty = 1
		}

		for rows.Next() {
			var ch domain.CatalogChild
			if err := rows.Scan(&ch.Type, &ch.Description, &ch.Quantity, &ch.Unit, &ch.CostUnitPrice, &ch.UnitPrice); err != nil {
				return nil, err
			}
			ch.Quantity = math.Round((ch.Quantity/baseQty)*1000) / 1000
			cat.Children = append(cat.Children, ch)
		}
	}

	childrenJSON, _ := json.Marshal(cat.Children)
	_, err = r.pool.Exec(ctx, `
		INSERT INTO catalog_items (id, type, description, unit, cost_unit_price, unit_price, children, created_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
	`, cat.ID, cat.Type, cat.Description, cat.Unit, cat.CostUnitPrice, cat.UnitPrice, childrenJSON, cat.CreatedAt)
	if err != nil {
		return nil, err
	}
	return cat, nil
}

func (r *PostgresProjectRepository) DeleteCatalogItem(ctx context.Context, catalogID uuid.UUID) error {
	_, err := r.pool.Exec(ctx, `DELETE FROM catalog_items WHERE id = $1`, catalogID)
	return err
}

func (r *PostgresProjectRepository) InsertCatalogItemToSection(
	ctx context.Context,
	sectionID, catalogID uuid.UUID,
	parentID *uuid.UUID,
) ([]*domain.Item, error) {
	var cat domain.CatalogItem
	var childrenRaw []byte
	err := r.pool.QueryRow(ctx, `
		SELECT id, type, description, unit, cost_unit_price, unit_price, children
		FROM catalog_items WHERE id = $1
	`, catalogID).Scan(
		&cat.ID, &cat.Type, &cat.Description, &cat.Unit,
		&cat.CostUnitPrice, &cat.UnitPrice, &childrenRaw,
	)
	if err != nil {
		return nil, err
	}
	_ = json.Unmarshal(childrenRaw, &cat.Children)

	mainItem := &domain.Item{
		ID:            uuid.New(),
		SectionID:     sectionID,
		ParentID:      parentID,
		Type:          cat.Type,
		Description:   cat.Description,
		Quantity:      1,
		Unit:          cat.Unit,
		CostUnitPrice: cat.CostUnitPrice,
		CostTotal:     cat.CostUnitPrice,
		UnitPrice:     cat.UnitPrice,
		TotalCost:     cat.UnitPrice,
	}
	if parentID != nil && mainItem.Type == "Работа" {
		mainItem.Type = "Материал"
	}

	if err := r.CreateItem(ctx, mainItem); err != nil {
		return nil, err
	}

	created := []*domain.Item{mainItem}

	if parentID == nil && len(cat.Children) > 0 {
		for _, ch := range cat.Children {
			qty := ch.Quantity
			if qty <= 0 {
				qty = 1
			}
			sub := &domain.Item{
				ID:            uuid.New(),
				SectionID:     sectionID,
				ParentID:      &mainItem.ID,
				Type:          ch.Type,
				Description:   ch.Description,
				Quantity:      qty,
				Unit:          ch.Unit,
				CostUnitPrice: ch.CostUnitPrice,
				CostTotal:     math.Round(qty*ch.CostUnitPrice*100) / 100,
				UnitPrice:     ch.UnitPrice,
				TotalCost:     math.Round(qty*ch.UnitPrice*100) / 100,
			}
			if err := r.CreateItem(ctx, sub); err != nil {
				return nil, err
			}
			created = append(created, sub)
		}
	}

	return created, nil
}

func (r *PostgresProjectRepository) ListContractors(ctx context.Context) ([]*domain.Contractor, error) {
	rows, err := r.pool.Query(ctx, `
		SELECT id, name, legal_name, inn, kpp, ogrn, legal_address,
		       bank_name, bik, checking_account, correspondent_account,
		       director_name, director_position, phone, specialty, created_at
		FROM contractors
		ORDER BY name ASC
	`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var list []*domain.Contractor
	for rows.Next() {
		var c domain.Contractor
		if err := rows.Scan(
			&c.ID, &c.Name, &c.LegalName, &c.INN, &c.KPP, &c.OGRN, &c.LegalAddress,
			&c.BankName, &c.BIK, &c.CheckingAccount, &c.CorrespondentAccount,
			&c.DirectorName, &c.DirectorPosition, &c.Phone, &c.Specialty, &c.CreatedAt,
		); err != nil {
			return nil, err
		}
		list = append(list, &c)
	}
	return list, nil
}

func (r *PostgresProjectRepository) CreateContractor(ctx context.Context, c *domain.Contractor) error {
	_, err := r.pool.Exec(ctx, `
		INSERT INTO contractors (
			id, name, legal_name, inn, kpp, ogrn, legal_address,
			bank_name, bik, checking_account, correspondent_account,
			director_name, director_position, phone, specialty, created_at
		)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)
	`,
		c.ID, c.Name, c.LegalName, c.INN, c.KPP, c.OGRN, c.LegalAddress,
		c.BankName, c.BIK, c.CheckingAccount, c.CorrespondentAccount,
		c.DirectorName, c.DirectorPosition, c.Phone, c.Specialty, c.CreatedAt,
	)
	return err
}

func (r *PostgresProjectRepository) UpdateContractor(ctx context.Context, c *domain.Contractor) error {
	_, err := r.pool.Exec(ctx, `
		UPDATE contractors
		SET name = $1,
		    legal_name = $2,
		    inn = $3,
		    kpp = $4,
		    ogrn = $5,
		    legal_address = $6,
		    bank_name = $7,
		    bik = $8,
		    checking_account = $9,
		    correspondent_account = $10,
		    director_name = $11,
		    director_position = $12,
		    phone = $13,
		    specialty = $14
		WHERE id = $15
	`,
		c.Name, c.LegalName, c.INN, c.KPP, c.OGRN, c.LegalAddress,
		c.BankName, c.BIK, c.CheckingAccount, c.CorrespondentAccount,
		c.DirectorName, c.DirectorPosition, c.Phone, c.Specialty, c.ID,
	)
	return err
}

func (r *PostgresProjectRepository) DeleteContractor(ctx context.Context, id uuid.UUID) error {
	_, err := r.pool.Exec(ctx, `DELETE FROM contractors WHERE id = $1`, id)
	return err
}

func (r *PostgresProjectRepository) AssignContractorToItems(ctx context.Context, itemIDs []uuid.UUID, contractorID *uuid.UUID) error {
	if len(itemIDs) == 0 {
		return nil
	}
	_, err := r.pool.Exec(ctx, `
		UPDATE items
		SET contractor_id = $1
		WHERE id = ANY($2)
	`, contractorID, itemIDs)
	return err
}
