export default function defineMyTravelMap(sequelize, DataTypes) {
  const define = (name, fields) =>
    sequelize.define(name, fields, {
      underscored: true,
      timestamps: true,
      freezeTableName: true,
    });
  const string = { type: DataTypes.STRING, allowNull: false };
  const integer = { type: DataTypes.INTEGER.UNSIGNED, allowNull: false };
  const active = {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: false,
  };

  const Product = define("my_travel_map_product", {
    name: { ...string },
    slug: { ...string, unique: true },
    description: DataTypes.TEXT,
    price_cents: { ...integer },
    image_url: DataTypes.STRING(2048),
    is_active: { ...active },
    sort_order: { ...integer, defaultValue: 0 },
  });
  const Config = define("my_travel_map_config", {
    id: { type: DataTypes.INTEGER, primaryKey: true },
    is_active: { ...active },
    partner_name: { ...string },
    order_email: { ...string },
    shipping_cents: { ...integer },
    free_shipping_quantity: { type: DataTypes.INTEGER.UNSIGNED },
    carrier: { ...string },
    payment_method: { ...string },
    shipping_country: { ...string },
    seller_name: { ...string },
    terms_url: { type: DataTypes.STRING(2048), allowNull: false },
    privacy_url: { type: DataTypes.STRING(2048), allowNull: false },
    banner_text: { type: DataTypes.TEXT, allowNull: false },
    cta_text: { ...string },
    banner_image_url: DataTypes.STRING(2048),
  });
  const ProductImage = define("my_travel_map_product_image", {
    product_id: { ...integer },
    image_url: { type: DataTypes.STRING(2048), allowNull: false },
    sort_order: { ...integer, defaultValue: 0 },
  });
  const Dispatch = define("my_travel_map_dispatch", {
    id: { type: DataTypes.STRING(36), primaryKey: true },
    article_id: { ...integer },
    status: { type: DataTypes.STRING(12), allowNull: false },
  });
  return { Product, ProductImage, Config, Dispatch };
}
