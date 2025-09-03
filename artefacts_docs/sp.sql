DROP PROCEDURE IF EXISTS register_subscriber;

DELIMITER //

CREATE PROCEDURE register_subscriber(
    IN p_logged_user VARCHAR(40),
    IN p_subno VARCHAR(12),
    IN p_entity_type CHAR(1),
    IN p_entity_name VARCHAR(45),
    IN p_entity_birth_date DATETIME,
    IN p_entity_place_birth VARCHAR(45),
    IN p_entity_address VARCHAR(45),
    IN p_entity_doc_id VARCHAR(15),
    IN p_entity_occupation VARCHAR(45),
    IN p_entity_gender CHAR(1),
    IN p_entity_optional_subno VARCHAR(45),
    IN p_doc_type CHAR(1),
    IN p_doc_issued_country  SMALLINT unsigned,
    IN p_doc_issued_city  INT unsigned,
    IN p_doc_issued_date DATETIME,
    IN p_doc_expiry_date DATETIME,
    IN p_doc_path1 VARCHAR(45),
    IN p_doc_path2 VARCHAR(45),
    OUT p_status TINYINT)
BEGIN
    DECLARE v_entity_id INT unsigned;
    DECLARE v_document_id  VARCHAR(15);
	DECLARE v_subno  VARCHAR(12);
    DECLARE v_count INT DEFAULT 0;
    DECLARE v_error_occurred BOOLEAN DEFAULT FALSE;
	DECLARE v_is_max_reached BOOLEAN DEFAULT FALSE;
    
	-- DECLARE v_errno INT;
	-- DECLARE v_text TEXT;
	-- DECLARE v_sqlstate CHAR(5);
    -- Declare a handler for any SQL exception
    DECLARE CONTINUE HANDLER FOR SQLEXCEPTION 
    BEGIN
        SET v_error_occurred = TRUE;
        -- GET DIAGNOSTICS CONDITION 1 
        -- v_errno = MYSQL_ERRNO, v_text = MESSAGE_TEXT, v_sqlstate = RETURNED_SQLSTATE;
        -- SET p_result_message = CONCAT('Error occurred: ', v_errno, ' (', v_sqlstate, '): ', v_text);
    END;
	
	SET p_status = 0;

    SELECT COUNT(*)
    INTO v_count
    FROM  entity E inner join msisdns M on E.entity_id = M.entity_id
    WHERE E.id_number= p_entity_doc_id;

    -- Check if the MSISDN already registered maximum of the msisdn allowed
    IF v_count >= 2 THEN
        SET p_status = 1;
        SET v_is_max_reached = TRUE;
    END IF;
    -- if subsriber did not reach maximum
	IF NOT v_is_max_reached THEN
		-- Start transaction
		START TRANSACTION;
		
		SET p_status = 0;
		IF v_count = 0 THEN
			-- First time number registering
			INSERT INTO entity (entity_type, name, date_birth, place_birth, address, id_number, ocupation, sex, second_msisdn) VALUES (p_entity_type, p_entity_name, p_entity_birth_date, p_entity_place_birth, p_entity_address, p_entity_doc_id, p_entity_occupation, p_entity_gender, p_entity_optional_subno);
			SET v_entity_id = LAST_INSERT_ID();
			INSERT INTO document (entity_id, document_type, issued_country_id, issued_city_id, issued_date, expiry_date, document_path1, document_path2) VALUES (v_entity_id, p_doc_type, p_doc_issued_country, p_doc_issued_city, p_doc_issued_date, p_doc_expiry_date, p_doc_path1, p_doc_path2);
		ELSE
			SELECT entity_id into v_entity_id from entity where id_number = p_entity_doc_id;
		END IF;
		-- Check if that particular MSISDN already exists in the database, means someone already registered it.
		SELECT count(*) INTO v_count FROM msisdns WHERE subno=p_subno;
		IF v_count > 0 THEN
			SET v_error_occurred = TRUE;
			SET p_status = 2;
		ELSE
			INSERT INTO msisdns (subno, entity_id) values (p_subno, v_entity_id);
			INSERT INTO action_history (agent_username, subno) VALUES ( p_logged_user, p_subno);
		END IF;
		-- Check if any error occurred during the process
		IF v_error_occurred THEN
			ROLLBACK;
			IF p_status != 2 THEN
				SET p_status = 9;
			END IF;
			-- SET p_result_message = CONCAT('Error occurred: ', v_errno, ' (', v_sqlstate, '): ', v_text);
		ELSE
			COMMIT;
			SET p_status = 0;
		END IF;
	END IF;
END //

DELIMITER ;
