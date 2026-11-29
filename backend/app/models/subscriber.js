export default (sequelize, DataTypes) => {
  const Subscriber = sequelize.define(
    "subscriber",
    {
      email: { type: DataTypes.STRING(200), allowNull: false, unique: true },
      signup_source: { type: DataTypes.STRING(32), allowNull: true },
      created_at: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: DataTypes.NOW,
      },
    },
    {
      underscored: true,
      timestamps: false,
      freezeTableName: true,
    },
  );

  return Subscriber;
};
