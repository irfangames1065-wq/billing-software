SET FOREIGN_KEY_CHECKS = 0;
CREATE TABLE IF NOT EXISTS `bill_items` (
	`id` varchar(36) NOT NULL,
	`bill_id` varchar(36) NOT NULL,
	`item_id` varchar(36),
	`item_name` varchar(255) NOT NULL,
	`hsn_code` varchar(20),
	`unit` varchar(20),
	`quantity` decimal(10,2) NOT NULL,
	`unit_price` decimal(10,2) NOT NULL,
	`discount_percent` decimal(5,2) DEFAULT '0.00',
	`tax_rate` decimal(5,2) DEFAULT '0.00',
	`total_price` decimal(12,2) NOT NULL,
	`display_order` int NOT NULL DEFAULT 0,
	`sort_order` int NOT NULL DEFAULT 0,
	`created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
	`updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
	`deleted_at` timestamp NULL DEFAULT NULL,
	CONSTRAINT `bill_items_id` PRIMARY KEY(`id`)
) DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS `bills` (
	`id` varchar(36) NOT NULL,
	`type` enum('sale','purchase') NOT NULL,
	`bill_class` enum('tax','rough','eway','debit_note','credit_note') NOT NULL,
	`bill_number` varchar(50) NOT NULL,
	`party_id` varchar(36),
	`language` enum('ta','en') DEFAULT 'en',
	`party_name` varchar(255),
	`party_address` text,
	`date` timestamp NOT NULL,
	`sub_total` decimal(12,2) NOT NULL,
	`discount_amount` decimal(12,2) DEFAULT '0.00',
	`tax_amount` decimal(12,2) DEFAULT '0.00',
	`round_off` decimal(10,2) DEFAULT '0.00',
	`total_amount` decimal(12,2) NOT NULL,
	`amount_paid` decimal(12,2) DEFAULT '0.00',
	`advance_amount` decimal(12,2) DEFAULT '0.00',
	`online_payment_amount` decimal(12,2) DEFAULT '0.00',
	`payment_mode` varchar(50) DEFAULT 'Cash',
	`supplier_type` enum('retailer','wholesaler') DEFAULT 'wholesaler',
	`status` enum('paid','unpaid','partial','draft') NOT NULL,
	`po_number` varchar(100),
	`eway_bill_number` varchar(50),
	`vehicle_number` varchar(20),
	`reference_number` varchar(100),
	`reference_date` varchar(50),
	`shipping_name` varchar(255),
	`shipping_address` text,
	`shipping_gstin` varchar(15),
	`shipping_phone` varchar(20),
	`dispatch_from_name` varchar(255),
	`dispatch_from_address` text,
	`notes` text,
	`show_bank_details` boolean DEFAULT true,
	`bank_details` json,
	`show_declaration` boolean DEFAULT true,
	`declaration` text,
	`show_terms` boolean DEFAULT false,
	`terms_of_delivery` text,
	`show_footer_message` boolean DEFAULT true,
	`footer_message_english` text,
	`footer_message_tamil` text,
	`created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
	`updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
	`deleted_at` timestamp NULL DEFAULT NULL,
	CONSTRAINT `bills_id` PRIMARY KEY(`id`),
	CONSTRAINT `bills_bill_number_unique` UNIQUE(`bill_number`)
) DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS `expense_categories` (
	`id` varchar(36) NOT NULL,
	`name` varchar(255) NOT NULL,
	`name_tamil` varchar(255),
	`created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
	`updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
	`deleted_at` timestamp NULL DEFAULT NULL,
	CONSTRAINT `expense_categories_id` PRIMARY KEY(`id`),
	CONSTRAINT `expense_categories_name_unique` UNIQUE(`name`)
) DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS `expenses` (
	`id` varchar(36) NOT NULL,
	`category_id` varchar(36) NOT NULL,
	`date` timestamp NOT NULL,
	`amount` decimal(12,2) NOT NULL,
	`payment_mode` varchar(50) NOT NULL DEFAULT 'Cash',
	`description` text,
	`created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
	`updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
	`deleted_at` timestamp NULL DEFAULT NULL,
	CONSTRAINT `expenses_id` PRIMARY KEY(`id`)
) DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS `inventory_categories` (
	`id` varchar(36) NOT NULL,
	`name` varchar(255) NOT NULL,
	`name_tamil` varchar(255),
	`scope` enum('global','sale','purchase') NOT NULL DEFAULT 'global',
	`sort_order` int NOT NULL DEFAULT 0,
	`created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
	`updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
	`deleted_at` timestamp NULL DEFAULT NULL,
	CONSTRAINT `inventory_categories_id` PRIMARY KEY(`id`)
) DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS `inventory_items` (
	`id` varchar(36) NOT NULL,
	`category_id` varchar(36),
	`item_type` enum('purchase','sale') NOT NULL DEFAULT 'purchase',
	`name` varchar(255) NOT NULL,
	`name_tamil` varchar(255),
	`tags` text,
	`barcode` varchar(255),
	`hsn_code` varchar(20),
	`unit` varchar(20) NOT NULL,
	`purchase_price` decimal(10,2) NOT NULL,
	`is_featured` boolean DEFAULT false,
	`retail_price` decimal(10,2),
	`wholesale_price` decimal(10,2),
	`stock_quantity` decimal(10,2) DEFAULT '0.00',
	`low_stock_alert` decimal(10,2) DEFAULT '0.00',
	`tax_rate` decimal(5,2) DEFAULT '0.00',
	`sort_order` int NOT NULL DEFAULT 0,
	`created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
	`updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
	`deleted_at` timestamp NULL DEFAULT NULL,
	CONSTRAINT `inventory_items_id` PRIMARY KEY(`id`)
) DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS `parties` (
	`id` varchar(36) NOT NULL,
	`type` enum('customer','supplier') NOT NULL,
	`customer_type` enum('retailer','wholesaler') NOT NULL DEFAULT 'retailer',
	`supplier_type` enum('retailer','wholesaler') NOT NULL DEFAULT 'retailer',
	`name` varchar(255) NOT NULL DEFAULT '',
	`name_tamil` varchar(255),
	`email` varchar(255),
	`phone` varchar(20),
	`address` text,
	`gstin` varchar(15),
	`vehicle_number` varchar(20),
	`created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
	`updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
	`deleted_at` timestamp NULL DEFAULT NULL,
	CONSTRAINT `parties_id` PRIMARY KEY(`id`)
) DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS `party_ledgers` (
	`id` varchar(36) NOT NULL,
	`party_id` varchar(36) NOT NULL,
	`transaction_date` timestamp NOT NULL,
	`type` enum('sale','purchase','payment_in','payment_out','opening') NOT NULL,
	`reference_id` varchar(36),
	`debit` decimal(12,2) DEFAULT '0.00',
	`credit` decimal(12,2) DEFAULT '0.00',
	`balance` decimal(12,2) NOT NULL,
	`description` text,
	`created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
	`updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
	`deleted_at` timestamp NULL DEFAULT NULL,
	CONSTRAINT `party_ledgers_id` PRIMARY KEY(`id`)
) DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS `payments` (
	`id` varchar(36) NOT NULL,
	`bill_id` varchar(36),
	`party_id` varchar(36),
	`type` enum('in','out') NOT NULL,
	`date` timestamp NOT NULL,
	`amount` decimal(12,2) NOT NULL,
	`payment_mode` varchar(50) NOT NULL DEFAULT 'Cash',
	`reference_number` varchar(100),
	`notes` text,
	`created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
	`updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
	`deleted_at` timestamp NULL DEFAULT NULL,
	CONSTRAINT `payments_id` PRIMARY KEY(`id`)
) DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS `print_templates` (
	`id` varchar(36) NOT NULL,
	`name` varchar(255) NOT NULL,
	`content` text NOT NULL,
	`is_default` boolean DEFAULT false,
	`created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
	`updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
	`deleted_at` timestamp NULL DEFAULT NULL,
	CONSTRAINT `print_templates_id` PRIMARY KEY(`id`)
) DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS `sessions` (
	`id` varchar(36) NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`expires_at` timestamp NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
	`updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
	`deleted_at` timestamp NULL DEFAULT NULL,
	CONSTRAINT `sessions_id` PRIMARY KEY(`id`)
) DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS `settings` (
	`id` varchar(36) NOT NULL,
	`key` varchar(255) NOT NULL,
	`value` json,
	`created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
	`updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
	`deleted_at` timestamp NULL DEFAULT NULL,
	CONSTRAINT `settings_id` PRIMARY KEY(`id`),
	CONSTRAINT `settings_key_unique` UNIQUE(`key`)
) DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS `tax_details` (
	`id` varchar(36) NOT NULL,
	`bill_id` varchar(36) NOT NULL,
	`tax_type` enum('CGST','SGST','IGST','CESS') NOT NULL,
	`tax_rate` decimal(5,2) NOT NULL,
	`taxable_amount` decimal(12,2) NOT NULL,
	`tax_amount` decimal(12,2) NOT NULL,
	CONSTRAINT `tax_details_id` PRIMARY KEY(`id`)
) DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS `taxes` (
	`id` varchar(36) NOT NULL,
	`name` varchar(50) NOT NULL,
	`rate` decimal(5,2) NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
	`updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
	`deleted_at` timestamp NULL DEFAULT NULL,
	CONSTRAINT `taxes_id` PRIMARY KEY(`id`)
) DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS `users` (
	`id` varchar(36) NOT NULL,
	`username` varchar(255) NOT NULL,
	`password_hash` varchar(255) NOT NULL,
	`role` enum('admin','staff') NOT NULL DEFAULT 'staff',
	`created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
	`updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
	`deleted_at` timestamp NULL DEFAULT NULL,
	CONSTRAINT `users_id` PRIMARY KEY(`id`),
	CONSTRAINT `users_username_unique` UNIQUE(`username`)
) DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS `quotations` (
	`id` varchar(36) NOT NULL,
	`quotation_no` varchar(50) NOT NULL,
	`title` varchar(255),
	`date` timestamp NOT NULL,
	`valid_until` timestamp NULL DEFAULT NULL,
	`customer_id` varchar(36),
	`status` varchar(50) NOT NULL DEFAULT 'Draft',
	`html_content` longtext,
	`structured_data` json,
	`total_amount` decimal(12,2),
	`created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
	`updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
	`deleted_at` timestamp NULL DEFAULT NULL,
	CONSTRAINT `quotations_id` PRIMARY KEY(`id`)
) DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE INDEX `pl_party_idx` ON `party_ledgers` (`party_id`);
CREATE INDEX `pl_date_idx` ON `party_ledgers` (`transaction_date`);
CREATE INDEX `bills_party_idx` ON `bills` (`party_id`);
CREATE INDEX `bills_date_idx` ON `bills` (`date`);
CREATE INDEX `bills_type_idx` ON `bills` (`type`);
CREATE INDEX `bi_bill_idx` ON `bill_items` (`bill_id`);
CREATE INDEX `bi_item_idx` ON `bill_items` (`item_id`);
CREATE INDEX `pay_party_idx` ON `payments` (`party_id`);
CREATE INDEX `pay_bill_idx` ON `payments` (`bill_id`);
CREATE INDEX `td_bill_idx` ON `tax_details` (`bill_id`);
CREATE INDEX `exp_category_idx` ON `expenses` (`category_id`);
CREATE INDEX `exp_date_idx` ON `expenses` (`date`);
CREATE INDEX `quot_no_idx` ON `quotations` (`quotation_no`);
CREATE INDEX `quot_date_idx` ON `quotations` (`date`);

CREATE TABLE IF NOT EXISTS `eway_bills` (
	`id` varchar(36) NOT NULL,
	`bill_id` varchar(36) NOT NULL,
	`status` enum('draft','prepared','generated','cancelled') NOT NULL DEFAULT 'draft',
	`eway_bill_number` varchar(50),
	`eway_bill_date` timestamp NULL DEFAULT NULL,
	`valid_until` timestamp NULL DEFAULT NULL,
	`supply_type` varchar(5) NOT NULL DEFAULT 'O',
	`sub_supply_type` varchar(50) NOT NULL DEFAULT '1',
	`doc_type` varchar(10) NOT NULL DEFAULT 'INV',
	`doc_no` varchar(50) NOT NULL,
	`doc_date` timestamp NOT NULL,
	`from_gstin` varchar(15) NOT NULL,
	`from_trd_name` varchar(255) NOT NULL,
	`from_addr1` text,
	`from_addr2` text,
	`from_place` varchar(100),
	`from_pincode` int,
	`from_state_code` int,
	`act_from_state_code` int,
	`to_gstin` varchar(15) NOT NULL,
	`to_trd_name` varchar(255) NOT NULL,
	`to_addr1` text,
	`to_addr2` text,
	`to_place` varchar(100),
	`to_pincode` int,
	`to_state_code` int,
	`act_to_state_code` int,
	`transaction_type` int NOT NULL DEFAULT 1,
	`dispatch_from_name` varchar(255),
	`dispatch_from_address` text,
	`shipping_name` varchar(255),
	`shipping_address` text,
	`shipping_gstin` varchar(15),
	`total_value` decimal(12,2) NOT NULL,
	`cgst_value` decimal(12,2) DEFAULT '0.00',
	`sgst_value` decimal(12,2) DEFAULT '0.00',
	`igst_value` decimal(12,2) DEFAULT '0.00',
	`cess_value` decimal(12,2) DEFAULT '0.00',
	`other_value` decimal(12,2) DEFAULT '0.00',
	`tot_inv_value` decimal(12,2) NOT NULL,
	`transporter_id` varchar(50),
	`transporter_name` varchar(255),
	`trans_doc_no` varchar(100),
	`trans_doc_date` varchar(50),
	`trans_mode` varchar(5) DEFAULT '1',
	`trans_distance` int DEFAULT 0,
	`vehicle_no` varchar(20),
	`vehicle_type` varchar(5) DEFAULT 'R',
	`item_list` json,
	`official_pdf_url` text,
	`invoice_attachment_url` text,
	`extracted_metadata` json,
	`cancel_reason` text,
	`cancel_date` timestamp NULL DEFAULT NULL,
	`created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
	`updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
	`deleted_at` timestamp NULL DEFAULT NULL,
	CONSTRAINT `eway_bills_id` PRIMARY KEY(`id`)
) DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `eway_bill_logs` (
	`id` varchar(36) NOT NULL,
	`eway_bill_id` varchar(36) NOT NULL,
	`action` varchar(50) NOT NULL,
	`details` text,
	`created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `eway_bill_logs_id` PRIMARY KEY(`id`)
) DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `idempotency_keys` (
	`key` varchar(128) NOT NULL,
	`resource_type` varchar(50) NOT NULL,
	`status` enum('pending','completed') NOT NULL DEFAULT 'pending',
	`response_code` int DEFAULT NULL,
	`response_body` json DEFAULT NULL,
	`bill_id` varchar(36) DEFAULT NULL,
	`bill_number` varchar(50) DEFAULT NULL,
	`created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
	`updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `idempotency_keys_key` PRIMARY KEY(`key`)
) DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX `ewb_bill_idx` ON `eway_bills` (`bill_id`);
CREATE INDEX `ewb_number_idx` ON `eway_bills` (`eway_bill_number`);
CREATE INDEX `ewb_status_idx` ON `eway_bills` (`status`);
CREATE INDEX `ewb_log_ewb_idx` ON `eway_bill_logs` (`eway_bill_id`);

CREATE TABLE IF NOT EXISTS `audit_logs` (
  `id` varchar(36) NOT NULL,
  `action` varchar(100) NOT NULL,
  `user_id` varchar(36),
  `username` varchar(100),
  `ip_address` varchar(50),
  `target_id` varchar(100),
  `details` text,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT `audit_logs_id` PRIMARY KEY(`id`)
);
CREATE INDEX `audit_logs_user_idx` ON `audit_logs` (`user_id`);
CREATE INDEX `audit_logs_action_idx` ON `audit_logs` (`action`);
CREATE INDEX `audit_logs_created_idx` ON `audit_logs` (`created_at`);

