import mysql from "mysql";
import { writeFile } from 'fs/promises';
import dotenv from "dotenv"

dotenv.config();

const dbhost = process.env.DB_HOST
const dbuser = process.env.DB_USER
const dbpass = process.env.DB_PASS
const dbname = process.env.DB_NAME
const dbport = process.env.DB_PORT
const base_url = process.env.SERVER_BASE_URL


const pool = mysql.createPool({
    host: dbhost,
    user: dbuser,
    password: dbpass,
    database: dbname,
    port: dbport,
    multipleStatements: true,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    //debug: true
});


function getConnection() {
    return new Promise((resolve, reject) => {
        pool.getConnection((err, connection) => {
            if (err) { 
                reject(`Error getting connection: ${err.message}`);
            } else {
                resolve(connection);
            }
        });
    });
}

function executeQuery(con, sql, params=[]){
    if(params){
        const p = new Promise((resolve, reject) => {
            con.query(sql, params, (err, rows) => {
                if (err) reject(`Error ==> ${err.message}`);
                    resolve(rows);
            });
        });
        return p;
    }
    const p = new Promise((resolve, reject) => {
            con.query(sql, (err, rows) => {
                if (err) reject(`Error ==> ${err.message}`);
                    resolve(rows);
            });
    });
    return p;

}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}


const SimController = {

    getCountries: async(req, res) =>{ 
        //await connection.connect();
        let conn = null;
        try{
            conn = await getConnection();
            const result = await executeQuery(conn, "SELECT * FROM country");
            //await connection.end();
            res.status(200).json({status: 0, message: "Countries fetched successfully", data: result});
            conn.release(); // Release the connection back to the pool
        }
        catch(err){
            if (conn)
                conn.release();
            console.error('Error fetching countries:', err);
            res.status(500).json({status: 999, message: `An error occurred while fetching countries: ${err.message}`});
        }
    },

    getStatesByCountry: async(req, res) =>{
        let conn = null;

        if (!req.params.countryId) {
            return res.status(400).json({status: 999, message: "Country ID is required"});
        }
        try{
            const countryId = req.params.countryId
            conn = await getConnection();
            const result = await executeQuery(conn, "SELECT * FROM state WHERE country_id = ?" , [countryId]);
            conn.release();
            res.status(200).json({status: 0, message: "State fetched successfully", data: result});
        }
        catch(err){
            if (conn)
                conn.release();
            console.error('Error fetching states:', err);
            res.status(500).json({status: 999, message: `An error occurred while fetching states: ${err.message}`});
        }
    },

    getCitiesByState: async(req, res) =>{
        //console.log("Fetching City: ", req.params.stateId);
        let conn = null;
        if (!req.params.stateId) {
            return res.status(400).json({status: 999, message: "State ID is required"});
        }
        try{
            const stateId = req.params.stateId
            //await connection.connect();
            conn = await getConnection();
            const result = await executeQuery(conn, "SELECT * FROM city WHERE state_id = ?" , [stateId]);
            conn.release();
            res.status(200).json({status: 0, message: "State fetched successfully", data: result}); 
        }
        catch(err){
            if (conn)
                conn.release();
            console.error('Error fetching cities:', err);
            res.status(500).json({status: 999, message: `An error occurred while fetching cities: ${err.message}`});
        }
    },

    registerSim: async(req, res) =>{

        //console.log("Body", req.body);

        sleep(2000);

        // Check if all required fields are present - top level
        const requiredFields = ['entity', 'document', 'image1', 'image2', 'username'];
        for (const field of requiredFields) {
             if (!req.body[field]) {
                 return res.status(400).json({error: "999", success:false, message: `Missing required field: ${field}`});
             }
        }

        // Validate entity object. Inner level validation
        const requiredEntityFields = ['msisdn', 'fullName', 'dateOfBirth', 'placeOfBirth', 'address', 'documentId', 'gender', 'documentType'];
        for (const field of requiredEntityFields) {
            if (!req.body.entity[field]) {
                return res.status(400).json({error: "999", success:false, message: `Missing required entity field: ${field}`});
            } 
        }
        // Validate document object. Inner level validation
        for (const field of ['countryId', 'cityId', 'issueDate', 'expiryDate']) {
            if (!req.body.document[field]) {
                return res.status(400).json({error: "999", success:false, message: `Missing required document field: ${field}`});
            }
        }
        
        const entity =req.body.entity; 
        const document = req.body.document;

        const filePrefix = entity.documentId;

        const image1 = req.body.image1;
        const image2 = req.body.image2;
        const username = req.body.username;

        const filePath1 = `./document_images/${filePrefix}_image1.jpg`;
        const filePath2 = `./document_images/${filePrefix}_image2.jpg`;

        console.log("File paths: ", filePath1, filePath2);
        console.log("image1 : ", image1.substring(0,30));
        console.log("image2 : ", image2.substring(0,30));

        const parameters = [
                username,
                entity.msisdn,
                'P',  // entity.entityType. 'P' for person, 'C' for company
                entity.fullName,
                entity.dateOfBirth,
                entity.placeOfBirth,
                entity.address,
                entity.documentId,
                entity.ocupation,
                entity.gender,
                entity.optionalMsisdn,
                entity.documentType,
                document.countryId,
                document.cityId,
                document.issueDate,
                document.expiryDate,
                filePath1,
                filePath2
        ]
        let conn = null;
        try{
            conn = await getConnection();
            const dbResponse = await executeQuery(conn, 'call register_subscriber(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?, @res); SELECT @res as resp', parameters);
            const dbStatus = dbResponse[1][0].resp;
            console.log("Response from DB procedure ", dbStatus);
            conn.release();
            if(dbStatus == 0){
                const buffer1 = Buffer.from(image1, 'base64');
                const buffer2 = Buffer.from(image2, 'base64');
                
                await writeFile(filePath1, buffer1);
                await writeFile(filePath2, buffer2);

                res.status(200).json({error: "0", success:true, message: "Transaction successful"});
            }
            else if (dbStatus == 1){
                res.status(200).json({error: "1", success:false, message: `Subscriber already reached maximum number of MSISDN allowed under Doc ID: ${entity.documentId}`});
            }
            else if (dbStatus == 2){
                console.log("MSISDN already registered by a subscriber");
                res.status(200).json({error: "2", success:false, message: "MSISDN already registered by a subscriber"});
            }
            else{
                res.status(200).json({error: "9", success:false, message: "Error while processing your request in the database"});
            }
        }
        catch(err){
            if (conn)
                conn.release();
            console.error('Error saving file:', err);
            res.status(500).json({error: "999", success:false, message: `An exception has occured while processing your request in the server| ${err.message}`});
        }
    },

    isRegistered: async(req, res) =>{
        if (!req.params.subno) {
            return res.status(400).json({error: "999", success:false, message: "MSISDN is required"});
        }
        const regex = /^96\d{7}$/;
        if (!regex.test(req.params.subno)) {
            return res.status(400).json({error: "999", success:false, message: "Invalid MSISDN format"});
        }
        const subno = req.params.subno
        let conn = null;
        try{
            conn = await getConnection();
            const result = await executeQuery(conn, `SELECT count(*) as cnt FROM msisdns WHERE subno=?`, [subno]);

            //console.log("Result: ", result[0].cnt);
            if(result[0].cnt > 0){
                const info = await executeQuery( conn, `select name,id_number from entity E inner join msisdns M on E.entity_id=M.entity_id where M.subno=?`, [subno]);
                //console.log("Info: ", info);
                res.status(200).json({'error': "0", success:true, message: `Already registered. Name: ${info[0].name}, ID: ${info[0].id_number}`});
            }
            else{
                res.status(404).json({'error': "1", success:false, message: "Subscriber not found"});
            }
            //console.log("After res.status");
            conn.release();
        }
        catch(err){
            console.error('Error checking registration:', err.message);
            if (conn)
                conn.release();
            res.status(500).json({error: "999", success:false, message: `An exception has occured while processing your request in the server: ${err.message}`});
        }   
    },
    getRegistries: async(req, res) =>{
        //console.log("Agent username: ", req.params.username);

        if (!req.params.username) {
            return res.status(400).json({status: 999, message: "Username is required"});
        }
        const username = req.params.username
        let conn = null;
        try{
            conn = await getConnection();
            const result = await executeQuery(conn, "select E.name, H.subno, H.transdate from entity E inner join msisdns M on E.entity_id=M.entity_id inner join action_history H on M.subno=H.subno where agent_username=? ORDER BY transdate desc limit 50", [username]);
            conn.release();
            res.status(200).json({status: 0, message: "State fetched successfully", data: result}); 
        }
        catch(err){ 
            console.error('Error fetching registries:', err);
            if (conn)
                conn.release();
            res.status(500).json({status: 999, message: `An error occurred while fetching registries: ${err.message}`});
        }       
    },
    getAgentStats: async(req, res) =>{
        if (!req.params.username) {
            return res.status(400).json({status: 999, message: "Username is required"});
        }
        const username = req.params.username
        let conn = null;
        try{
            conn = await getConnection();
            const result = await executeQuery(conn, "select date(H.transdate) date, count(*) as count from action_history H where agent_username=? group by date(H.transdate) order by date desc", [username]);
            
            res.status(200).json({status: 0, message: "State fetched successfully", data: result});
        }
        catch(err){ 
            console.error('Error fetching agent stats:', err);
            if (conn)
                conn.release();
            res.status(500).json({status: 999, message: `An error occurred while fetching agent stats: ${err.message}`});
        }
    },
    getSubnoByCardno: async(req, res) =>{
        //console.log("Cardno: ", req.params.cardno);
        const regex = /^09130\d{7}$/;
        if (!req.params.cardno) {
            return res.status(400).json({status: 999, message: "SIM Card number is required"});
        }
        if (!regex.test(req.params.cardno)) {
            return res.status(400).json({status: 999, message: "Invalid SIM Card format"});
        }
        const cardno = req.params.cardno
        try{

            const response = await fetch(`http://10.100.2.25/get_subno.php?cardno=${cardno}`);
            const data = await response.json();
            //console.log(data);
    
            if (data.length)
                res.status(200).json({status: 0, message: "Subno fetched successfully",subno: data[0].SUBNO}); 
            else
                res.status(404).json({status: 1, message: "Not able to find correspondent subno",subno:"Number not found"}); 
        }
        catch(err){
            console.error('Error fetching subno by cardno:', err);
            res.status(500).json({status: 999, message: `An error occurred while fetching subno by cardno: ${err.message}`});
        }
    },
    login: async(req, res) =>{

        const {username, password} = req.body;
        let conn = null;
        try{
            conn = await getConnection();
            const data = await executeQuery(conn, `select username, fullname from login where username=? and password=sha1(?) and is_active=?`, [username, password, 'Y']);
            //console.log(data)
            if (data.length > 0){
                await executeQuery(conn, "UPDATE login SET last_login=now() WHERE username=?", [username]);
                res.status(200).json({status: 0, message: "Login successfull", user:data[0]})
            }
            else
                res.status(400).json({status: 1, message: "Login failed", user:null})
            conn.release();
        }
        catch(err){
            console.error('Error during login:', err);
            if (conn)
                conn.release();
            res.status(500).json({status: 999, message: `An error occurred while processing your request: ${err.message}`});
        }
    },

    getSubscriberInfo: async(req, res) =>{
        //console.log("Agent username: ", req.params.username);
        const regex = /^96\d{7}$/;
        if (!req.params.subno) {
            return res.status(400).json({status: 999, message: "Subscriber number is required"});
        }
        if (!regex.test(req.params.subno)) {
            return res.status(400).json({status: 999, message: "Invalid MSISDN"});
        }
        const subno  = req.params.subno
        let conn = null;
        try{
            conn = await getConnection();
            const result = await executeQuery(conn, "select M.subno, E.entity_id, E.entity_type, E.name, E.date_birth, E.place_birth, E.address, E.id_number, \
                E.ocupation, E.sex, E.created_at, E.second_msisdn, D.document_type, C.country_name, CC.city_name, D.issued_date, D.expiry_date, \
                CONCAT(?, '/api/v1/sim/image/1/', M.subno) image1, CONCAT(?, '/api/v1/sim/image/2/', M.subno) image2 \
                from entity E inner join document D on E.entity_id=D.entity_id \
                INNER JOIN country C on D.issued_country_id = C.country_id \
                INNER JOIN state S on C.country_id= S.country_id \
                INNER JOIN city CC on S.state_id = CC.state_id \
                inner join msisdns M on E.entity_id = M.entity_id where D.issued_city_id = CC.city_id and  M.subno=?", [base_url, base_url, subno]);
            
            console.log("Result len: ", result.length);
            
            if (result.length > 0)
                res.status(200).json({status: 0, message: "Info retrieved successfully", data: result[0]});  
            else
                res.status(404).json({status: 1, message: "Subscriber not found", data:null});
             // Release the connection back to the pool
            conn.release();
        }
        catch(err){
            if (conn)
                conn.release();
            console.error('Error fetching subscriber info:', err);
            res.status(500).json({status: 999, message: `An error occurred while fetching subscriber info: ${err.message}`});
        }
    },

    getSubscriberInfoAndCount: async(req, res) =>{

        //TODO Need to pass msisdn and documentId.
        // 1. Check if msisdn is registered already
        // 2. Check how many msisdns are registered under this document ID - OK already done
        // 3. If only one msisdn is registered, return the subscriber info

        const {subno, documentId} = req.body;

        // For debugging purpose only
        await sleep(2000);

        let conn = null;
        try{
            conn = await getConnection();

            const subnoResult = await executeQuery(conn, `select count(1) as subscount from msisdns where subno=?`, [subno]);
            const countSubno = subnoResult[0].subscount;

            if(countSubno === 1){
                conn.release();
                return res.status(404).json({status: -1, message: `Subscriber number ${subno} already registered`, data:null});
            }

            // check how many msisdns are registered under this document ID

            const countResult = await executeQuery(conn, `select count(1) as ccount from entity E inner join msisdns M on E.entity_id=M.entity_id where id_number=?`, [documentId]);
            const countMsisdnRegistered = countResult[0].ccount;
            //console.log("Count: ", countMsisdnRegistered);

            if(countMsisdnRegistered === 1){
                const entityResult = await executeQuery(conn, "select name, id_number, entity_id,  date_birth from entity where id_number=?;", [documentId]);
                if(entityResult.length > 0){
                    conn.release();
                    return res.status(200).json({status: 0, message: "Info retrieved successfully", data: entityResult[0]});
                }
                conn.release();
                return res.status(404).json({status: 1, message: `Not able to get information of the user using doc_id $documentId`, data:null});
              
            }
            conn.release();
            return res.status(404).json({status: 2, message: "There is no any registration under this document ID " + documentId , data:null});
        }
        catch(err){
            if (conn)
                conn.release();
            console.error('Error fetching subscriber info:', err);
            res.status(500).json({status: 999, message: `An error occurred while fetching subscriber info: ${err.message}`});
        }
    },

    smartRegister: async(req, res) =>{

        //TODO Need to pass msisdn and documentId.
        // 1. Check if msisdn is registered already
        // 2. Check how many msisdns are registered under this document ID - OK already done
        // 3. If only one msisdn is registered, return the subscriber info

        console.log("Body", req.body);

        const {subno, entityId} = req.body;

        let conn = null;
        try{
            conn = await getConnection();

            const dbResp = await executeQuery(conn, `insert into msisdns (subno, entity_id) values (?, ?)`, [subno, entityId]);
            if (dbResp.affectedRows > 0){
               res.status(200).json({error: "0", success:true, message: "Transaction successful"});
            }
            conn.release();
        }
        catch(err){
            if (conn)
                conn.release();
            console.error('Error fetching subscriber info:', err);
            res.status(500).json({status: 999, message: `An error occurred while fetching subscriber info: ${err.message}`});
        }
    },

    getImageUrls: async(req, res) =>{
        const imageId  = req.params.id
        const subno  = req.params.subno

        const validteSubnoRegex = /^96\d{7}$/; // Example regex for validating subscriber number (9 to 15 digits)
        
        //TODO: Validate imageId and subno.
        // imageId should be either 1 or 2 and Int
        // subno should be a valid subscriber number. Validate using regex or database query.

        if(!imageId || !subno){
            return res.status(400).json({status: 1, message: "Image ID or Subscriber number is missing"});
        }

        if(!validteSubnoRegex.test(subno)){
            return res.status(400).json({status: 2, message: "Invalid Subscriber number format"});
        }
        // const result = await executeQuery("select E.name, H.subno, H.transdate from entity E inner join msisdns M on E.entity_id=M.entity_id inner join action_history H on M.subno=H.subno where agent_username=? ORDER BY transdate desc", [username]);
        if(isNaN(imageId)){
            return res.status(400).json({status: 3, message: "Image ID should be numeric"});
        }
        if(imageId != 1 && imageId != 2){
            return res.status(400).json({status: 4, message: "Invalid Image ID. It should be either 1 or 2"});
        }
        let conn = null;
        try{
            conn = await getConnection();

      
            //const result = await executeQuery(conn, "select subno from msisdns where subno=?", [subno]);

            const result = await executeQuery(conn, "select E.id_number from entity E inner join msisdns M on E.entity_id=M.entity_id where subno=?", [subno]);
            
            conn.release();
            if(result.length == 0){
                return res.status(404).json({status: 5, message: "Subscriber number not found"});
            }

            const imagePrex = result[0].id_number

            console.log(`./document_images/${imagePrex}_image1.jpg`)

            res.set("Content-Type", "image/jpeg")
            if(imageId == 1)
                res.sendFile(`./document_images/${imagePrex}_image1.jpg`, {root: '.'});
            else
                res.sendFile(`./document_images/${imagePrex}_image2.jpg`, {root: '.'}); 
        }
        catch(err){
            console.error('Error fetching image URLs:', err);
            if (conn)
                conn.release();
            res.status(500).json({status: 999, message: `An error occurred while fetching image URLs: ${err.message}`});
        }
    }
    // userAuthMiddleware: (req, res, next) =>{
    //     //console.log(req.headers)
    //     const authHeader = req.headers["authorization"]
    //     if (!authHeader){
    //         return res.status(401).json({status:4001, message: "Authorization Token missing"})
    //     }
    //     const token = authHeader.split(" ")[1]
    //     if (!token){
    //         res.status(401).json({status:4001, message: "Not Authorized"})
    //     }

    //     try {
    //         const decoded = jwt.verify(token, SECRET);
    //         //console.log("JWT Decoded ", decoded)
    //         next()
    //     } catch (error) {
    //         res.status(500).json({status:5001, message: error})
    //     }
    // }
}

export default SimController;