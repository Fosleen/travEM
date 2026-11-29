export default (sequelize, DataTypes) =>
  sequelize.define(
    "newsletter_welcome_settings",
    {
      id: { type: DataTypes.INTEGER, primaryKey: true },
      image_url: { type: DataTypes.STRING(2048), allowNull: false },
    },
    {
      freezeTableName: true,
      timestamps: false,
    },
  );
