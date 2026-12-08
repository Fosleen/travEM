import { Sequelize } from "sequelize";
import dbConfig from "./config/db-config.js";

// On Linux the shell's own USER variable wins over .env, so servers set DATABASE_URL.
const sequelizeConnection = new Sequelize(
  process.env.DATABASE_URL ||
    `${dbConfig.DIALECT}://${dbConfig.USER}:${dbConfig.PASSWORD}@${dbConfig.HOST}:${dbConfig.PORT}/${dbConfig.DATABASE}`,
);

sequelizeConnection
  .authenticate()
  .then(() => {
    console.log("Database connection established");
  })
  .catch((error) => {
    console.error("Unable to connect to the database:", error);
    throw error;
  });

export default sequelizeConnection;
