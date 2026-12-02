"use strict";


/* =========================================
   BỔ SUNG ĐẠI LÝ NẠP KIM CƯƠNG
   LIVESTREAM PRO
========================================= */

const NEW_TOPUP_AGENTS = [

  // ĐẠI LÝ THỨ 2
  {
    uid: "Agent_TopUp_1",
    bank: {
      name: "Vietcombank",
      account: "1017495554",
      owner: "Nguyễn Phương Vũ",
      qr: "/images/topup/qr-phuong-vu.png"
    }
  },

  // ĐẠI LÝ THỨ 3
  {
    uid: "Agent_TopUp_2",
    bank: {
      name: "Techcombank",
      account: "2888388888",
      owner: "Hoàng Kim Hiệp",
      qr: "/images/topup/qr-hoang-hiep.png"
    }
  },

  // ĐẠI LÝ THỨ 4
    {
    uid: "KimDogCat",
    bank: {
      name: "Techcombank",
      account: "9919891995",
      owner: "Nguyễn Vinh Luân",
      qr: "/images/topup/qr-kimdogcat.png"
    }
  },

    // ĐẠI LÝ THỨ 5
    {
    uid: "Thao9999",
    bank: {
      name: "BIDV",
      account: "8886770506",
      owner: "Phan Thị Thảo",
      qr: "/images/topup/qr-phanthithao.png"
    }
  }


];


function bankFor(item) {

  const bank = item?.bank;
  const result = {};

  for (const key of [
    "name", "account", "owner", "qr"
  ]) {

    const value = bank?.[key] ?? "";

    if (
      typeof value !== "string" ||
      value !== value.trim() ||
      /[\x00-\x1f\x7f]/.test(value) ||
      (key !== "qr" && !value) ||
      /^(TEN_NGAN_HANG_|SO_TAI_KHOAN_|TEN_CHU_TAI_KHOAN_)/.test(value)
    ) {
      throw new Error("INVALID_AGENT_BANK_CONFIG");
    }

    result[key] = value;

  }

  return result;

}


async function readAgents(client) {

  const config = new Map();

  for (const item of NEW_TOPUP_AGENTS) {

    if (
      typeof item.uid !== "string" ||
      !item.uid ||
      item.uid !== item.uid.trim() ||
      item.uid.startsWith("UID_DAI_LY_") ||
      config.has(item.uid)
    ) {
      throw new Error("INVALID_AGENT_CONFIG");
    }

    config.set(item.uid, bankFor(item));

  }

  const result = await client.query(`

    SELECT
      p.uid,
      p.profile_data->>'name' AS name,
      p.profile_data->>'avatar' AS avatar

    FROM lsp_accounts.profiles p

    JOIN lsp_accounts.credentials c
      ON c.uid = p.uid

    WHERE (

      c.authorization_data->'account'->>'role'
        = 'agent'

      OR c.authorization_data->'account'->'roles'
        ? 'agent'

    )

    AND COALESCE(
      c.authorization_data->'profile'->'accountBlocked',
      'false'::jsonb
    ) = 'false'::jsonb

    AND NOT EXISTS (
      SELECT 1 FROM lsp_accounts.closures x
      WHERE x.uid = p.uid
    )

    AND NOT EXISTS (
      SELECT 1 FROM lsp_deletion_stage.tombstones t
      WHERE t.uid_hash = encode(
        sha256(convert_to(p.uid,'UTF8')),
        'hex'
      )
    )

    ORDER BY p.uid COLLATE "C"

  `);

  return result.rows.map(row => {

    const bank = config.get(row.uid);

    if (!bank) {
      throw new Error("AGENT_BANK_CONFIG_MISSING");
    }

    return {
      uid: row.uid,
      name: row.name || row.uid,
      avatar: row.avatar || "",
      bank: bank.name,
      account: bank.account,
      owner: bank.owner,
      qr: bank.qr
    };

  });

}

module.exports = {
  NEW_TOPUP_AGENTS,
  readAgents
};

