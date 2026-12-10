import { MigrationInterface, QueryRunner } from "typeorm";

export class UpgradeV21796990000000 implements MigrationInterface {
    name = 'UpgradeV21796990000000'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "vendors" ADD "description" text NOT NULL DEFAULT ''`);
        await queryRunner.query(`ALTER TABLE "vendors" ADD "logoUrl" character varying NOT NULL DEFAULT ''`);
        await queryRunner.query(`ALTER TABLE "vendors" ADD "bannerUrl" character varying NOT NULL DEFAULT ''`);
        await queryRunner.query(`ALTER TABLE "vendors" ADD "phone" character varying NOT NULL DEFAULT ''`);
        await queryRunner.query(`ALTER TABLE "vendors" ADD "city" character varying NOT NULL DEFAULT ''`);

        await queryRunner.query(`ALTER TABLE "users" ADD "phone" character varying NOT NULL DEFAULT ''`);
        await queryRunner.query(`ALTER TABLE "users" ADD "defaultAddress" character varying NOT NULL DEFAULT ''`);
        await queryRunner.query(`ALTER TABLE "users" ADD "defaultCity" character varying NOT NULL DEFAULT ''`);

        await queryRunner.query(`ALTER TABLE "categories" ADD "icon" character varying NOT NULL DEFAULT '🛍️'`);

        await queryRunner.query(`ALTER TABLE "products" ADD "tags" text NOT NULL DEFAULT ''`);
        await queryRunner.query(`ALTER TABLE "products" ADD "featured" boolean NOT NULL DEFAULT false`);
        await queryRunner.query(`ALTER TABLE "products" ADD "ratingAvg" numeric(3,2) NOT NULL DEFAULT 0`);
        await queryRunner.query(`ALTER TABLE "products" ADD "reviewCount" integer NOT NULL DEFAULT 0`);

        await queryRunner.query(`ALTER TABLE "variants" ADD "compareAtPrice" integer`);

        await queryRunner.query(`CREATE TABLE "wishlist_items" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "userId" uuid NOT NULL, "productId" uuid NOT NULL, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "UQ_wishlist_user_prod" UNIQUE ("userId", "productId"), CONSTRAINT "PK_wishlist_items" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_wishlist_user" ON "wishlist_items" ("userId")`);
        await queryRunner.query(`ALTER TABLE "wishlist_items" ADD CONSTRAINT "FK_wishlist_product" FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);

        await queryRunner.query(`CREATE TABLE "reviews" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "productId" uuid NOT NULL, "userId" uuid NOT NULL, "rating" integer NOT NULL, "comment" text NOT NULL DEFAULT '', "createdAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "UQ_review_user_prod" UNIQUE ("userId", "productId"), CONSTRAINT "CHK_review_rating" CHECK ("rating" >= 1 AND "rating" <= 5), CONSTRAINT "PK_reviews" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_reviews_product" ON "reviews" ("productId")`);
        await queryRunner.query(`ALTER TABLE "reviews" ADD CONSTRAINT "FK_reviews_product" FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "reviews" ADD CONSTRAINT "FK_reviews_user" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);

        await queryRunner.query(`CREATE TYPE "public"."coupons_discounttype_enum" AS ENUM('PERCENTAGE', 'FIXED')`);
        await queryRunner.query(`CREATE TABLE "coupons" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "code" character varying NOT NULL, "discountType" "public"."coupons_discounttype_enum" NOT NULL DEFAULT 'PERCENTAGE', "value" integer NOT NULL, "minOrderAmount" integer NOT NULL DEFAULT 0, "maxDiscount" integer, "usageLimit" integer NOT NULL DEFAULT 1000, "usedCount" integer NOT NULL DEFAULT 0, "active" boolean NOT NULL DEFAULT true, "expiresAt" TIMESTAMP WITH TIME ZONE, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "UQ_coupon_code" UNIQUE ("code"), CONSTRAINT "CHK_coupon_val" CHECK ("value" > 0), CONSTRAINT "PK_coupons" PRIMARY KEY ("id"))`);

        await queryRunner.query(`ALTER TABLE "orders" ADD "orderNote" text NOT NULL DEFAULT ''`);
        await queryRunner.query(`ALTER TABLE "orders" ADD "discountAmount" integer NOT NULL DEFAULT 0`);
        await queryRunner.query(`ALTER TABLE "orders" ADD "couponCode" character varying`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "orders" DROP COLUMN "couponCode"`);
        await queryRunner.query(`ALTER TABLE "orders" DROP COLUMN "discountAmount"`);
        await queryRunner.query(`ALTER TABLE "orders" DROP COLUMN "orderNote"`);
        await queryRunner.query(`DROP TABLE "coupons"`);
        await queryRunner.query(`DROP TYPE "public"."coupons_discounttype_enum"`);
        await queryRunner.query(`ALTER TABLE "reviews" DROP CONSTRAINT "FK_reviews_user"`);
        await queryRunner.query(`ALTER TABLE "reviews" DROP CONSTRAINT "FK_reviews_product"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_reviews_product"`);
        await queryRunner.query(`DROP TABLE "reviews"`);
        await queryRunner.query(`ALTER TABLE "wishlist_items" DROP CONSTRAINT "FK_wishlist_product"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_wishlist_user"`);
        await queryRunner.query(`DROP TABLE "wishlist_items"`);
        await queryRunner.query(`ALTER TABLE "variants" DROP COLUMN "compareAtPrice"`);
        await queryRunner.query(`ALTER TABLE "products" DROP COLUMN "reviewCount"`);
        await queryRunner.query(`ALTER TABLE "products" DROP COLUMN "ratingAvg"`);
        await queryRunner.query(`ALTER TABLE "products" DROP COLUMN "featured"`);
        await queryRunner.query(`ALTER TABLE "products" DROP COLUMN "tags"`);
        await queryRunner.query(`ALTER TABLE "categories" DROP COLUMN "icon"`);
        await queryRunner.query(`ALTER TABLE "users" DROP COLUMN "defaultCity"`);
        await queryRunner.query(`ALTER TABLE "users" DROP COLUMN "defaultAddress"`);
        await queryRunner.query(`ALTER TABLE "users" DROP COLUMN "phone"`);
        await queryRunner.query(`ALTER TABLE "vendors" DROP COLUMN "city"`);
        await queryRunner.query(`ALTER TABLE "vendors" DROP COLUMN "phone"`);
        await queryRunner.query(`ALTER TABLE "vendors" DROP COLUMN "bannerUrl"`);
        await queryRunner.query(`ALTER TABLE "vendors" DROP COLUMN "logoUrl"`);
        await queryRunner.query(`ALTER TABLE "vendors" DROP COLUMN "description"`);
    }
}
