import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { DataTypes, Sequelize } from "sequelize";
import defineAirport from "../app/models/airport.js";

// OurAirports public-domain snapshot, built 2026-11-06.
// Source: https://ourairports.com/data/
// Source SHA-256: e2e65a3ddaf76170c0e2c373cb8b68597bdf3b59d243c4d6db454d48498ba6d7
async function readSeed() {
  const seed = await readFile(
    new URL("./data/airports.tsv", import.meta.url),
    "utf8",
  );
  const [header, ...lines] = seed.trimEnd().split(/\r?\n/);
  if (
    header !== "code\tcity\tname\tcountry\tcontinent\tscheduled" ||
    lines.length !== 8799
  ) {
    throw new Error("Unexpected airport seed header or row count");
  }
  const codes = new Set();
  return lines.map((line) => {
    const columns = line.split("\t");
    const [code, city, name, country, continent, scheduled] = columns;
    if (
      columns.length !== 6 ||
      !/^[A-Z]{3}$/.test(code) ||
      codes.has(code) ||
      !city ||
      !name ||
      !/^[A-Z]{2}$/.test(country) ||
      !/^[A-Z]{2}$/.test(continent) ||
      !["0", "1"].includes(scheduled)
    ) {
      throw new Error(`Invalid airport seed row for ${code}`);
    }
    codes.add(code);
    return {
      code,
      city,
      name,
      country,
      continent,
      scheduled: scheduled === "1",
    };
  });
}

export async function migrateAirportCatalog(sequelize) {
  const rows = await readSeed();
  const Airport =
    sequelize.models.Airport || defineAirport(sequelize, DataTypes);
  // Default model sync only creates this table if it is absent.
  await Airport.sync();
  return sequelize.transaction(async (transaction) => {
    const existing = await Airport.findAll({
      attributes: ["code"],
      raw: true,
      transaction,
    });
    const codes = new Set(existing.map(({ code }) => code));
    const missing = rows.filter(({ code }) => !codes.has(code));
    for (let offset = 0; offset < missing.length; offset += 500) {
      await Airport.bulkCreate(missing.slice(offset, offset + 500), {
        transaction,
      });
    }
    return missing.length;
  });
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const { default: config } = await import("../app/config/db-config.js");
  const sequelize = new Sequelize(
    config.DATABASE,
    config.USER,
    config.PASSWORD,
    {
      host: config.HOST,
      port: config.PORT,
      dialect: config.DIALECT,
      logging: false,
    },
  );
  try {
    const inserted = await migrateAirportCatalog(sequelize);
    console.log(
      `Airport catalog migration complete. Inserted ${inserted} airports.`,
    );
  } finally {
    await sequelize.close();
  }
}
