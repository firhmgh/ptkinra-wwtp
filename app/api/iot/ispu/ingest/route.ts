import { NextResponse } from "next/server";
import { getDemoStore, newId } from "@/lib/server/demo-store";

export async function POST(request: Request) {
  const apiKey = request.headers.get("x-device-key");
  if (!apiKey) {
    return NextResponse.json(
      { status: false, message: "Header X-Device-Key wajib disertakan." },
      { status: 401 }
    );
  }

  try {
    const body = await request.json();
    const score = Number(body.ispu_score);
    if (Number.isNaN(score) || score < 0) {
      return NextResponse.json({ status: false, message: "Nilai ispu_score tidak valid." }, { status: 400 });
    }

    const category =
      score <= 50
        ? "baik"
        : score <= 100
        ? "sedang"
        : score <= 200
        ? "tidak_sehat"
        : score <= 300
        ? "sangat_tidak_sehat"
        : "berbahaya";

    const store = getDemoStore();
    const station = store.ispuStations[0];
    const rec = {
      id: newId("ir"),
      station_id: station.id,
      station_code: station.station_code,
      station_name: station.station_name,
      measured_at: new Date().toISOString(),
      ispu_score: score,
      ispu_category: category as "baik" | "sedang" | "tidak_sehat" | "sangat_tidak_sehat" | "berbahaya",
      critical_parameter: String(body.critical_parameter || "PM2.5"),
      pollutants_payload: body.pollutants_payload || {},
      ingest_source: "iot_sensor" as const,
      is_demo: true,
    };
    store.ispuReadings.unshift(rec);
    return NextResponse.json({ status: true, data: rec }, { status: 201 });
  } catch {
    return NextResponse.json({ status: false, message: "Payload tidak valid." }, { status: 400 });
  }
}
