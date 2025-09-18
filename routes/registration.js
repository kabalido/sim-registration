import express from "express";


import SimController from "../controller/sim_controller.js";

const router = express.Router();

router.get("/countries", SimController.getCountries);
router.get("/countries/:countryId/states", SimController.getStatesByCountry);
router.get("/states/:stateId/cities", SimController.getCitiesByState);
router.get("/subscriber/:subno", SimController.isRegistered);
router.get("/regs/:username", SimController.getRegistries);
router.get("/stats/:username", SimController.getAgentStats);
router.get("/tabs/:cardno", SimController.getSubnoByCardno);
router.post("/create", SimController.registerSim);
router.post("/login", SimController.login);

// TODO: Uncomment when update functionality is implemented
//router.post("/update", SimController.updateSim);

router.get("/info/:subno", SimController.getSubscriberInfo);
router.get("/image/:id/:subno", SimController.getImageUrls);

router.post("/info2", SimController.getSubscriberInfoAndCount);

//router.post("/smartreg", SimController.smartRegister);

// // Proctected Routes
// router.get("/", UserController.userAuthMiddleware, UserController.getUsers);
// router.get("/:username", UserController.userAuthMiddleware, UserController.getUser);
// router.put("/:username", UserController.userAuthMiddleware, UserController.updateUser);
// router.delete("/:username", UserController.userAuthMiddleware, UserController.deleteUser);

export default router;
