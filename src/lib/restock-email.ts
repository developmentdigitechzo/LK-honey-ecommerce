export interface RestockEmailParams {
  customerName?: string;
  productName: string;
  shade: string;
  shadeHex?: string;
  variantSize?: string;
  productUrl: string;
  appUrl?: string;
}

/**
 * Generates an elegant, high-converting HTML email for Zuhi Hijabs restock notifications.
 * Features:
 * - Brand styling (Royal Plum #663a8b & Deep Rose #b1276f)
 * - Restocked Shade Highlight Badge
 * - Large, prominent "Shop Now" Call to Action button
 * - Direct product link
 * - Mobile responsive table layout
 */
export function generateRestockEmailHtml(params: RestockEmailParams): string {
  const name = params.customerName?.trim() ? params.customerName.trim() : "Valued Customer";
  const shadeName = params.shade || "Your Preferred Shade";
  const swatchHex = params.shadeHex || "#b1276f";
  const directLink = params.productUrl;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Back in Stock: ${params.productName} (${shadeName})</title>
</head>
<body style="margin: 0; padding: 0; background-color: #fcf8fa; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #2d1238; line-height: 1.6;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #fcf8fa; padding: 24px 12px;">
    <tr>
      <td align="center">
        <!-- Main Email Container -->
        <table role="presentation" width="100%" style="max-width: 580px; background-color: #ffffff; border-radius: 20px; overflow: hidden; border: 1px solid #ebd3e2; box-shadow: 0 10px 25px rgba(102, 58, 139, 0.06);">
          
          <!-- Header Banner -->
          <tr>
            <td style="background: linear-gradient(135deg, #4a154b 0%, #663a8b 50%, #b1276f 100%); padding: 32px 24px; text-align: center;">
              <span style="display: inline-block; background-color: rgba(255, 255, 255, 0.18); color: #fff; font-size: 11px; font-weight: 700; letter-spacing: 0.15em; text-transform: uppercase; padding: 5px 14px; border-radius: 30px; margin-bottom: 12px; border: 1px solid rgba(255,255,255,0.25);">
                ✨ BACK IN STOCK ALERT
              </span>
              <h1 style="margin: 0; color: #ffffff; font-size: 26px; font-weight: 800; letter-spacing: -0.02em; line-height: 1.25;">
                Zuhi Hijabs
              </h1>
              <p style="margin: 6px 0 0; color: #fbe6f2; font-size: 13px; font-weight: 500;">
                100% Premium Modest Boutique
              </p>
            </td>
          </tr>

          <!-- Body Content -->
          <tr>
            <td style="padding: 32px 28px 20px;">
              <p style="font-size: 16px; margin: 0 0 14px; color: #2d1238;">
                Assalamu alaikum <b>${name}</b>,
              </p>
              
              <p style="font-size: 15px; margin: 0 0 20px; color: #55405a; line-height: 1.6;">
                Great news! You asked to be notified when this shade is back, and a fresh batch has just landed in our boutique.
              </p>

              <!-- Product Highlight Card -->
              <table role="presentation" width="100%" style="background-color: #fff9fc; border: 1.5px solid #f1d3e4; border-radius: 16px; margin: 0 0 26px; padding: 20px;">
                <tr>
                  <td>
                    <p style="margin: 0 0 4px; font-size: 11px; text-transform: uppercase; letter-spacing: 0.1em; color: #8d2560; font-weight: 700;">
                      Restocked Design
                    </p>
                    <h2 style="margin: 0 0 12px; font-size: 19px; color: #2d1238; font-weight: 700;">
                      ${params.productName}
                    </h2>

                    <!-- Shade Badge with swatch -->
                    <div style="display: inline-block; background-color: #ffffff; border: 1px solid #e7c2d8; padding: 7px 14px; border-radius: 30px; margin-bottom: 12px;">
                      <table role="presentation" cellspacing="0" cellpadding="0" style="display: inline-table;">
                        <tr>
                          <td style="width: 14px; height: 14px; border-radius: 50%; background-color: ${swatchHex}; border: 1px solid rgba(0,0,0,0.15); vertical-align: middle;"></td>
                          <td style="padding-left: 8px; font-size: 13px; font-weight: 700; color: #663a8b; vertical-align: middle;">
                            Shade: ${shadeName}
                          </td>
                        </tr>
                      </table>
                    </div>

                    ${params.variantSize ? `
                    <p style="margin: 4px 0 0; font-size: 12px; color: #66506a;">
                      Size: <b>${params.variantSize}</b>
                    </p>` : ""}

                    <p style="margin: 12px 0 0; font-size: 13px; color: #b1276f; font-weight: 600;">
                      ⚡ Limited pieces restocked for this shade. Pieces sell out fast!
                    </p>
                  </td>
                </tr>
              </table>

              <!-- Action Call to Action Button: SHOP NOW -->
              <table role="presentation" width="100%" style="margin: 0 0 24px;">
                <tr>
                  <td align="center">
                    <a href="${directLink}" target="_blank" style="display: inline-block; width: 85%; max-width: 380px; background-color: #663a8b; color: #ffffff; font-size: 16px; font-weight: 700; text-decoration: none; text-align: center; padding: 15px 24px; border-radius: 14px; box-shadow: 0 4px 15px rgba(102, 58, 139, 0.35); letter-spacing: 0.02em;">
                      Shop Now — Place Your Order →
                    </a>
                  </td>
                </tr>
              </table>

              <p style="font-size: 12px; color: #7d6b80; text-align: center; margin: 0 0 20px;">
                Button not working? Copy and paste this link in your browser:<br>
                <a href="${directLink}" style="color: #663a8b; word-break: break-all;">${directLink}</a>
              </p>

              <!-- Boutique Perks -->
              <table role="presentation" width="100%" style="border-top: 1px solid #f1e2ec; padding-top: 18px; margin-top: 10px;">
                <tr>
                  <td style="font-size: 12px; color: #6e5c70; text-align: center; line-height: 1.8;">
                    🌸 <b>Free Shipping</b> on 10+ Hijabs &nbsp;•&nbsp; 📦 <b>Fast Dispatch</b> Across India &nbsp;•&nbsp; 💎 <b>100% Quality Checked</b>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background-color: #faf4f8; padding: 20px 24px; text-align: center; border-top: 1px solid #ebd3e2;">
              <p style="margin: 0 0 4px; font-size: 12px; color: #7a687d; font-weight: 600;">
                Zuhi Hijabs Boutique
              </p>
              <p style="margin: 0 0 8px; font-size: 11px; color: #9c899f;">
                5, Vasantham Garden, Amman Kovil Road, Kuniyamuthur, Coimbatore - 641008
              </p>
              <p style="margin: 0; font-size: 11px; color: #a89aa9;">
                You received this email because you requested a restock alert for this shade on our website.
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}
