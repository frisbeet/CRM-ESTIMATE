package postgres

import (
	"context"
	"encoding/json"
	"fmt"
	"math"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/myuser/app/internal/projects/domain"
	"github.com/myuser/app/internal/projects/port"
)

type PostgresProjectRepository struct {
	pool *pgxpool.Pool
}

func NewPostgresProjectRepository(pool *pgxpool.Pool) port.ProjectRepository {
	return &PostgresProjectRepository{pool: pool}
}

func (r *PostgresProjectRepository) CreateProject(
	ctx context.Context,
	project *domain.Project,
) error {

	_, err := r.pool.Exec(ctx, `
		INSERT INTO projects (
			id,
			name,
			source_file_name,
			import_status,
			created_at,
			updated_at
		)
		VALUES ($1, $2, $3, $4, $5, $6)
	`,
		project.ID,
		project.Name,
		project.SourceFileName,
		project.ImportStatus,
		project.CreatedAt,
		project.UpdatedAt,
	)

	return err
}

func (r *PostgresProjectRepository) UpdateImportStatus(
	ctx context.Context,
	projectID uuid.UUID,
	status string,
) error {

	_, err := r.pool.Exec(ctx, `
		UPDATE projects
		SET import_status = $1,
		    updated_at = now()
		WHERE id = $2
	`,
		status,
		projectID,
	)

	return err
}

func (r *PostgresProjectRepository) SaveSectionsAndItems(
	ctx context.Context,
	project *domain.Project,
) error {

	tx, err := r.pool.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)

	// ---------- BULK INSERT SECTIONS ----------

	sectionRows := make([][]interface{}, 0)

	for secIdx, s := range project.Sections {
		sectionRows = append(sectionRows, []interface{}{
			s.ID,
			project.ID,
			s.Name,
			secIdx,
		})
	}

	if len(sectionRows) > 0 {
		_, err = tx.CopyFrom(
			ctx,
			pgx.Identifier{"sections"},
			[]string{"id", "project_id", "name", "position"},
			pgx.CopyFromRows(sectionRows),
		)
		if err != nil {
			return err
		}
	}

	// ---------- BULK INSERT ITEMS ----------

	itemRows := make([][]interface{}, 0)

	for _, s := range project.Sections {
		for itemIdx, i := range s.Items {
			itemRows = append(itemRows, []interface{}{
				i.ID,
				s.ID,
				i.ParentID,
				i.Type,
				i.Description,
				i.Quantity,
				i.Unit,
				i.CostUnitPrice,
				i.CostTotal,
				i.UnitPrice,
				i.LaborCost,
				i.TotalCost,
				itemIdx,
			})
		}
	}

	if len(itemRows) > 0 {
		_, err = tx.CopyFrom(
			ctx,
			pgx.Identifier{"items"},
			[]string{
				"id",
				"section_id",
				"parent_id",
				"type",
				"description",
				"quantity",
				"unit",
				"cost_unit_price",
				"cost_total",
				"unit_price",
				"labor_cost",
				"total_cost",
				"position",
			},
			pgx.CopyFromRows(itemRows),
		)
		if err != nil {
			return err
		}
	}

	return tx.Commit(ctx)
}

func (r *PostgresProjectRepository) ListProjects(
	ctx context.Context,
) ([]*domain.Project, error) {

	rows, err := r.pool.Query(ctx, `
		SELECT id,
		       name,
		       source_file_name,
		       import_status,
		       created_at,
		       updated_at,
		       vat_rate,
			   status
		FROM projects
		ORDER BY created_at DESC
	`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var projects []*domain.Project

	for rows.Next() {
		var p domain.Project
		if err := rows.Scan(
			&p.ID,
			&p.Name,
			&p.SourceFileName,
			&p.ImportStatus,
			&p.CreatedAt,
			&p.UpdatedAt,
			&p.VatRate,
			&p.Status,
		); err != nil {
			return nil, err
		}
		projects = append(projects, &p)
	}

	return projects, nil
}

func (r *PostgresProjectRepository) GetProjectByID(
	ctx context.Context,
	id uuid.UUID,
) (*domain.Project, error) {

	var p domain.Project

	err := r.pool.QueryRow(ctx, `
		SELECT id,
		       name,
		       source_file_name,
		       import_status,
		       created_at,
		       updated_at,
		       vat_rate,
			   status
		FROM projects
		WHERE id = $1
	`, id).Scan(
		&p.ID,
		&p.Name,
		&p.SourceFileName,
		&p.ImportStatus,
		&p.CreatedAt,
		&p.UpdatedAt,
		&p.VatRate,
		&p.Status,
	)
	if err != nil {
		return nil, err
	}

	// Загружаем разделы проекта
	secRows, err := r.pool.Query(ctx, `
		SELECT id, project_id, name
		FROM sections
		WHERE project_id = $1
		ORDER BY position ASC, id ASC
	`, id)
	if err != nil {
		return nil, err
	}
	defer secRows.Close()

	sectionMap := make(map[uuid.UUID]*domain.Section)
	p.Sections = []*domain.Section{}

	for secRows.Next() {
		var s domain.Section
		if err := secRows.Scan(&s.ID, &s.ProjectID, &s.Name); err != nil {
			return nil, err
		}
		s.Items = []*domain.Item{}
		p.Sections = append(p.Sections, &s)
		sectionMap[s.ID] = &s
	}

	// Загружаем позиции для всех разделов этого проекта
	// Загружаем позиции для всех разделов этого проекта
	itemRows, err := r.pool.Query(ctx, `
		SELECT i.id,
		       i.section_id,
		       i.parent_id,
		       i.type,
		       i.description,
		       i.quantity,
		       i.unit,
		       i.cost_unit_price,
		       i.cost_total,
		       i.unit_price,
		       i.labor_cost,
		       i.total_cost,
		       i.contractor_id,
		       i.completed_quantity,
			   to_char(i.closed_date, 'YYYY-MM-DD')
		FROM items i
		JOIN sections s ON i.section_id = s.id
		WHERE s.project_id = $1
		ORDER BY i.position ASC, i.id ASC
	`, id)
	if err != nil {
		return nil, err
	}
	defer itemRows.Close()

	for itemRows.Next() {
		var item domain.Item
		if err := itemRows.Scan(
			&item.ID,
			&item.SectionID,
			&item.ParentID,
			&item.Type,
			&item.Description,
			&item.Quantity,
			&item.Unit,
			&item.CostUnitPrice,
			&item.CostTotal,
			&item.UnitPrice,
			&item.LaborCost,
			&item.TotalCost,
			&item.ContractorID,
			&item.CompletedQuantity,
			&item.ClosedDate,
		); err != nil {
			return nil, err
		}
		if sec, ok := sectionMap[item.SectionID]; ok {
			sec.Items = append(sec.Items, &item)
		}
	}

	return &p, nil
}

func (r *PostgresProjectRepository) DeleteProject(
	ctx context.Context,
	id uuid.UUID,
) error {
	_, err := r.pool.Exec(ctx, `DELETE FROM projects WHERE id = $1`, id)
	return err
}

func (r *PostgresProjectRepository) CreateItem(
	ctx context.Context,
	item *domain.Item,
) error {
	tx, err := r.pool.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)

	var insertPos int

	if item.ParentID == nil {
		err = tx.QueryRow(ctx,
			`SELECT COALESCE(MAX(position) + 1, 0) FROM items WHERE section_id = $1`,
			item.SectionID,
		).Scan(&insertPos)
		if err != nil {
			return err
		}
	} else {
		// Находим максимальную позицию среди родительской работы и её существующих ресурсов
		err = tx.QueryRow(ctx, `
			SELECT COALESCE(MAX(position) + 1, 0)
			FROM items
			WHERE id = $1 OR parent_id = $1
		`, *item.ParentID).Scan(&insertPos)
		if err != nil {
			return err
		}

		// Сдвигаем все последующие элементы раздела вниз на 1
		_, err = tx.Exec(ctx, `
			UPDATE items
			SET position = position + 1
			WHERE section_id = $1 AND position >= $2
		`, item.SectionID, insertPos)
		if err != nil {
			return err
		}
	}

	_, err = tx.Exec(ctx, `
		INSERT INTO items (
			id, section_id, parent_id, type, description, quantity, unit,
			cost_unit_price, cost_total, unit_price, labor_cost, total_cost, position
		)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
	`,
		item.ID,
		item.SectionID,
		item.ParentID,
		item.Type,
		item.Description,
		item.Quantity,
		item.Unit,
		item.CostUnitPrice,
		item.CostTotal,
		item.UnitPrice,
		item.LaborCost,
		item.TotalCost,
		insertPos,
	)
	if err != nil {
		return err
	}

	return tx.Commit(ctx)
}

func (r *PostgresProjectRepository) UpdateItem(
	ctx context.Context,
	item *domain.Item,
) error {
	var hasProgress bool
	err := r.pool.QueryRow(ctx, `
		SELECT EXISTS(
			SELECT 1 FROM items
			WHERE (id = $1 OR parent_id = $1)
			  AND (completed_quantity > 0 OR is_closed = TRUE)
		)
	`, item.ID).Scan(&hasProgress)
	if err == nil && hasProgress {
		return fmt.Errorf("нельзя изменять позицию, по которой уже зафиксирован прогресс")
	}

	_, err = r.pool.Exec(ctx, `
		UPDATE items
		SET type = $1,
		    description = $2,
		    quantity = $3,
		    unit = $4,
		    cost_unit_price = $5,
		    cost_total = $6,
		    unit_price = $7,
		    total_cost = $8,
		    contractor_id = $9
		WHERE id = $10
	`,
		item.Type,
		item.Description,
		item.Quantity,
		item.Unit,
		item.CostUnitPrice,
		item.CostTotal,
		item.UnitPrice,
		item.TotalCost,
		item.ContractorID,
		item.ID,
	)
	if err != nil {
		return err
	}

	// Если обновили основную работу — каскадно назначаем этого же подрядчика на все её вложенные ресурсы
	if item.ParentID == nil {
		_, err = r.pool.Exec(ctx, `
			UPDATE items
			SET contractor_id = $1
			WHERE parent_id = $2
		`, item.ContractorID, item.ID)
	}

	return err
}

func (r *PostgresProjectRepository) DeleteItem(
	ctx context.Context,
	id uuid.UUID,
) error {
	var hasProgress bool
	err := r.pool.QueryRow(ctx, `
		SELECT EXISTS(
			SELECT 1 FROM items
			WHERE (id = $1 OR parent_id = $1)
			  AND (completed_quantity > 0 OR is_closed = TRUE)
		)
	`, id).Scan(&hasProgress)
	if err == nil && hasProgress {
		return fmt.Errorf("нельзя удалить позицию, по которой уже зафиксирован прогресс")
	}

	_, err = r.pool.Exec(ctx, `DELETE FROM items WHERE id = $1`, id)
	return err
}

func (r *PostgresProjectRepository) CreateSection(
	ctx context.Context,
	section *domain.Section,
) error {
	_, err := r.pool.Exec(ctx, `
		INSERT INTO sections (id, project_id, name)
		VALUES ($1, $2, $3)
	`, section.ID, section.ProjectID, section.Name)
	return err
}

func (r *PostgresProjectRepository) UpdateSection(
	ctx context.Context,
	id uuid.UUID,
	name string,
) error {
	_, err := r.pool.Exec(ctx, `
		UPDATE sections
		SET name = $1
		WHERE id = $2
	`, name, id)
	return err
}

func (r *PostgresProjectRepository) DeleteSection(
	ctx context.Context,
	id uuid.UUID,
) error {
	_, err := r.pool.Exec(ctx, `DELETE FROM sections WHERE id = $1`, id)
	return err
}

func (r *PostgresProjectRepository) ReorderSections(
	ctx context.Context,
	projectID uuid.UUID,
	sectionIDs []uuid.UUID,
) error {
	tx, err := r.pool.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)

	for idx, secID := range sectionIDs {
		if _, err := tx.Exec(ctx,
			`UPDATE sections SET position = $1 WHERE id = $2 AND project_id = $3`,
			idx, secID, projectID,
		); err != nil {
			return err
		}
	}

	return tx.Commit(ctx)
}

func (r *PostgresProjectRepository) ReorderItems(
	ctx context.Context,
	sectionID uuid.UUID,
	itemIDs []uuid.UUID,
) error {
	tx, err := r.pool.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)

	for idx, itemID := range itemIDs {
		if _, err := tx.Exec(ctx,
			`UPDATE items SET position = $1 WHERE id = $2 AND section_id = $3`,
			idx, itemID, sectionID,
		); err != nil {
			return err
		}
	}

	return tx.Commit(ctx)
}

func (r *PostgresProjectRepository) ApplyProjectMarkup(ctx context.Context, projectID uuid.UUID, markupPercent float64) error {
	factor := 1.0 + markupPercent/100.0
	query := `
		UPDATE items i
		SET 
			unit_price = ROUND((i.cost_unit_price * $1)::numeric, 2),
			total_cost = ROUND((i.quantity * ROUND((i.cost_unit_price * $1)::numeric, 2))::numeric, 2)
		FROM sections s
		WHERE i.section_id = s.id
		  AND s.project_id = $2
		  AND NOT EXISTS (SELECT 1 FROM items child WHERE child.parent_id = i.id)
	`
	_, err := r.pool.Exec(ctx, query, factor, projectID)
	return err
}

func (r *PostgresProjectRepository) ApplySectionMarkup(ctx context.Context, sectionID uuid.UUID, markupPercent float64) error {
	factor := 1.0 + markupPercent/100.0
	query := `
		UPDATE items i
		SET 
			unit_price = ROUND((i.cost_unit_price * $1)::numeric, 2),
			total_cost = ROUND((i.quantity * ROUND((i.cost_unit_price * $1)::numeric, 2))::numeric, 2)
		WHERE i.section_id = $2
		  AND NOT EXISTS (SELECT 1 FROM items child WHERE child.parent_id = i.id)
	`
	_, err := r.pool.Exec(ctx, query, factor, sectionID)
	return err
}

func (r *PostgresProjectRepository) ApplyItemsMarkup(ctx context.Context, itemIDs []uuid.UUID, markupPercent float64) error {
	if len(itemIDs) == 0 {
		return nil
	}
	factor := 1.0 + markupPercent/100.0
	query := `
		UPDATE items i
		SET 
			unit_price = ROUND((i.cost_unit_price * $1)::numeric, 2),
			total_cost = ROUND((i.quantity * ROUND((i.cost_unit_price * $1)::numeric, 2))::numeric, 2)
		WHERE i.id = ANY($2)
		  AND NOT EXISTS (SELECT 1 FROM items child WHERE child.parent_id = i.id)
	`
	_, err := r.pool.Exec(ctx, query, factor, itemIDs)
	return err
}

func (r *PostgresProjectRepository) DeleteItems(ctx context.Context, itemIDs []uuid.UUID) error {
	if len(itemIDs) == 0 {
		return nil
	}
	// Удаляем сами позиции и их возможные дочерние ресурсы
	query := `DELETE FROM items WHERE id = ANY($1) OR parent_id = ANY($1)`
	_, err := r.pool.Exec(ctx, query, itemIDs)
	return err
}

func (r *PostgresProjectRepository) DuplicateSection(
	ctx context.Context,
	sectionID uuid.UUID,
) (*domain.Section, error) {
	tx, err := r.pool.Begin(ctx)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback(ctx)

	var projectID uuid.UUID
	var origName string
	err = tx.QueryRow(ctx, `SELECT project_id, name FROM sections WHERE id = $1`, sectionID).
		Scan(&projectID, &origName)
	if err != nil {
		return nil, err
	}

	newSection := &domain.Section{
		ID:        uuid.New(),
		ProjectID: projectID,
		Name:      origName + " (копия)",
		Items:     []*domain.Item{},
	}

	_, err = tx.Exec(ctx, `
		INSERT INTO sections (id, project_id, name, position)
		VALUES (
			$1, $2, $3,
			COALESCE((SELECT MAX(position) + 1 FROM sections WHERE project_id = $2), 0)
		)
	`, newSection.ID, newSection.ProjectID, newSection.Name)
	if err != nil {
		return nil, err
	}

	rows, err := tx.Query(ctx, `
		SELECT id, parent_id, type, description, quantity, unit,
		       cost_unit_price, cost_total, unit_price, labor_cost, total_cost
		FROM items
		WHERE section_id = $1
		ORDER BY position ASC, id ASC
	`, sectionID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	type origRow struct {
		oldID    uuid.UUID
		parentID *uuid.UUID
		item     domain.Item
	}
	var origRows []origRow
	idMap := make(map[uuid.UUID]uuid.UUID)

	for rows.Next() {
		var r origRow
		if err := rows.Scan(
			&r.oldID, &r.parentID, &r.item.Type, &r.item.Description,
			&r.item.Quantity, &r.item.Unit, &r.item.CostUnitPrice,
			&r.item.CostTotal, &r.item.UnitPrice, &r.item.LaborCost, &r.item.TotalCost,
		); err != nil {
			return nil, err
		}
		newID := uuid.New()
		idMap[r.oldID] = newID
		r.item.ID = newID
		r.item.SectionID = newSection.ID
		origRows = append(origRows, r)
	}
	rows.Close()

	for idx, r := range origRows {
		if r.parentID != nil {
			if mappedParent, ok := idMap[*r.parentID]; ok {
				r.item.ParentID = &mappedParent
			}
		}
		_, err = tx.Exec(ctx, `
			INSERT INTO items (
				id, section_id, parent_id, type, description, quantity, unit,
				cost_unit_price, cost_total, unit_price, labor_cost, total_cost, position
			) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
		`,
			r.item.ID, r.item.SectionID, r.item.ParentID, r.item.Type, r.item.Description,
			r.item.Quantity, r.item.Unit, r.item.CostUnitPrice, r.item.CostTotal,
			r.item.UnitPrice, r.item.LaborCost, r.item.TotalCost, idx,
		)
		if err != nil {
			return nil, err
		}
		itemCopy := r.item
		newSection.Items = append(newSection.Items, &itemCopy)
	}

	if err := tx.Commit(ctx); err != nil {
		return nil, err
	}
	return newSection, nil
}

func (r *PostgresProjectRepository) DuplicateItem(
	ctx context.Context,
	itemID uuid.UUID,
) ([]*domain.Item, error) {
	tx, err := r.pool.Begin(ctx)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback(ctx)

	var root domain.Item
	err = tx.QueryRow(ctx, `
		SELECT id, section_id, parent_id, type, description, quantity, unit,
		       cost_unit_price, cost_total, unit_price, labor_cost, total_cost
		FROM items WHERE id = $1
	`, itemID).Scan(
		&root.ID, &root.SectionID, &root.ParentID, &root.Type, &root.Description,
		&root.Quantity, &root.Unit, &root.CostUnitPrice, &root.CostTotal,
		&root.UnitPrice, &root.LaborCost, &root.TotalCost,
	)
	if err != nil {
		return nil, err
	}

	newRootID := uuid.New()
	root.ID = newRootID
	root.Description = root.Description + " (копия)"

	var created []*domain.Item
	created = append(created, &root)

	// Если дублируем основную работу — забираем и клонируем все её ресурсы
	if root.ParentID == nil {
		rows, err := tx.Query(ctx, `
			SELECT type, description, quantity, unit,
			       cost_unit_price, cost_total, unit_price, labor_cost, total_cost
			FROM items
			WHERE parent_id = $1
			ORDER BY position ASC, id ASC
		`, itemID)
		if err != nil {
			return nil, err
		}
		for rows.Next() {
			var ch domain.Item
			if err := rows.Scan(
				&ch.Type, &ch.Description, &ch.Quantity, &ch.Unit,
				&ch.CostUnitPrice, &ch.CostTotal, &ch.UnitPrice, &ch.LaborCost, &ch.TotalCost,
			); err != nil {
				rows.Close()
				return nil, err
			}
			ch.ID = uuid.New()
			ch.SectionID = root.SectionID
			ch.ParentID = &newRootID
			created = append(created, &ch)
		}
		rows.Close()
	}

	var maxPos int
	_ = tx.QueryRow(ctx, `SELECT COALESCE(MAX(position), -1) FROM items WHERE section_id = $1`, root.SectionID).Scan(&maxPos)

	for idx, it := range created {
		_, err = tx.Exec(ctx, `
			INSERT INTO items (
				id, section_id, parent_id, type, description, quantity, unit,
				cost_unit_price, cost_total, unit_price, labor_cost, total_cost, position
			) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
		`,
			it.ID, it.SectionID, it.ParentID, it.Type, it.Description,
			it.Quantity, it.Unit, it.CostUnitPrice, it.CostTotal,
			it.UnitPrice, it.LaborCost, it.TotalCost, maxPos+1+idx,
		)
		if err != nil {
			return nil, err
		}
	}

	if err := tx.Commit(ctx); err != nil {
		return nil, err
	}
	return created, nil
}

func (r *PostgresProjectRepository) UpdateProjectVat(
	ctx context.Context,
	projectID uuid.UUID,
	vatRate float64,
) error {
	_, err := r.pool.Exec(ctx, `UPDATE projects SET vat_rate = $1, updated_at = now() WHERE id = $2`, vatRate, projectID)
	return err
}
func (r *PostgresProjectRepository) ListCatalogItems(
	ctx context.Context,
	search string,
) ([]*domain.CatalogItem, error) {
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

func (r *PostgresProjectRepository) SaveItemToCatalog(
	ctx context.Context,
	itemID uuid.UUID,
) (*domain.CatalogItem, error) {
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

	// Если сохраняем работу — забираем все её вложенные ресурсы (нормы расхода на 1 ед. работы)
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
			// Сохраняем норму ресурса на 1 единицу работы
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

	// Если вставили работу со справочными ресурсами — создаём и все её ресурсы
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

func (r *PostgresProjectRepository) DeleteContractor(ctx context.Context, id uuid.UUID) error {
	_, err := r.pool.Exec(ctx, `DELETE FROM contractors WHERE id = $1`, id)
	return err
}

func (r *PostgresProjectRepository) UpdateItemProgress(ctx context.Context, itemID uuid.UUID, completedQty float64) error {
	_, err := r.pool.Exec(ctx, `UPDATE items SET completed_quantity = $1 WHERE id = $2`, completedQty, itemID)
	return err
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

func (r *PostgresProjectRepository) AssignContractorToItems(
	ctx context.Context,
	itemIDs []uuid.UUID,
	contractorID *uuid.UUID,
) error {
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

func (r *PostgresProjectRepository) ListItemProgress(
	ctx context.Context,
	itemID uuid.UUID,
) ([]*domain.ProgressEntry, error) {
	rows, err := r.pool.Query(ctx, `
		SELECT id, item_id, to_char(work_date, 'YYYY-MM-DD'), quantity, note, created_at
		FROM item_progress_logs
		WHERE item_id = $1
		ORDER BY work_date ASC, created_at ASC
	`, itemID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var list []*domain.ProgressEntry
	for rows.Next() {
		var e domain.ProgressEntry
		if err := rows.Scan(&e.ID, &e.ItemID, &e.WorkDate, &e.Quantity, &e.Note, &e.CreatedAt); err != nil {
			return nil, err
		}
		list = append(list, &e)
	}
	return list, nil
}

func (r *PostgresProjectRepository) AddItemProgressEntry(
	ctx context.Context,
	entry *domain.ProgressEntry,
) (float64, error) {
	tx, err := r.pool.Begin(ctx)
	if err != nil {
		return 0, err
	}
	defer tx.Rollback(ctx)

	_, err = tx.Exec(ctx, `
		INSERT INTO item_progress_logs (id, item_id, work_date, quantity, note, created_at)
		VALUES ($1, $2, $3::date, $4, $5, $6)
	`, entry.ID, entry.ItemID, entry.WorkDate, entry.Quantity, entry.Note, entry.CreatedAt)
	if err != nil {
		return 0, err
	}

	var totalCompleted float64
	err = tx.QueryRow(ctx, `
		UPDATE items
		SET completed_quantity = COALESCE((
			SELECT ROUND(SUM(quantity)::numeric, 3)
			FROM item_progress_logs
			WHERE item_id = $1
		), 0)
		WHERE id = $1
		RETURNING completed_quantity
	`, entry.ItemID).Scan(&totalCompleted)
	if err != nil {
		return 0, err
	}

	if err := tx.Commit(ctx); err != nil {
		return 0, err
	}
	return totalCompleted, nil
}

func (r *PostgresProjectRepository) DeleteItemProgressEntry(
	ctx context.Context,
	entryID uuid.UUID,
) (uuid.UUID, float64, error) {
	tx, err := r.pool.Begin(ctx)
	if err != nil {
		return uuid.Nil, 0, err
	}
	defer tx.Rollback(ctx)

	var itemID uuid.UUID
	err = tx.QueryRow(ctx, `DELETE FROM item_progress_logs WHERE id = $1 RETURNING item_id`, entryID).Scan(&itemID)
	if err != nil {
		return uuid.Nil, 0, err
	}

	var totalCompleted float64
	err = tx.QueryRow(ctx, `
		UPDATE items
		SET completed_quantity = COALESCE((
			SELECT ROUND(SUM(quantity)::numeric, 3)
			FROM item_progress_logs
			WHERE item_id = $1
		), 0)
		WHERE id = $1
		RETURNING completed_quantity
	`, itemID).Scan(&totalCompleted)
	if err != nil {
		return uuid.Nil, 0, err
	}

	if err := tx.Commit(ctx); err != nil {
		return uuid.Nil, 0, err
	}
	return itemID, totalCompleted, nil
}

func (r *PostgresProjectRepository) SetItemClosed(
	ctx context.Context,
	itemID uuid.UUID,
	isClosed bool,
	closedDate *string,
) error {
	if !isClosed {
		_, err := r.pool.Exec(ctx, `UPDATE items SET is_closed = FALSE, closed_date = NULL WHERE id = $1`, itemID)
		return err
	}
	_, err := r.pool.Exec(ctx, `
		UPDATE items
		SET is_closed = TRUE,
		    closed_date = COALESCE($2::date, CURRENT_DATE)
		WHERE id = $1
	`, itemID, closedDate)
	return err
}

func (r *PostgresProjectRepository) UpdateProjectStatus(ctx context.Context, projectID uuid.UUID, status string) error {
	_, err := r.pool.Exec(ctx, `UPDATE projects SET status = $1, updated_at = now() WHERE id = $2`, status, projectID)
	return err
}
