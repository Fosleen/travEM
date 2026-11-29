export default function defineAirport(sequelize, DataTypes) {
  return sequelize.define(
    "Airport",
    {
      code: { type: DataTypes.STRING(3), primaryKey: true },
      city: { type: DataTypes.STRING, allowNull: false },
      name: { type: DataTypes.STRING, allowNull: false },
      country: { type: DataTypes.STRING(2), allowNull: false },
      continent: { type: DataTypes.STRING(2), allowNull: false },
      scheduled: { type: DataTypes.BOOLEAN, allowNull: false },
    },
    { tableName: "airport_catalog", timestamps: false },
  );
}
