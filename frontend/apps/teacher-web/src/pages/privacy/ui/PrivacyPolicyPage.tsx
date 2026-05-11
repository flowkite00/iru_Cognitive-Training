import {
  collectionRows,
  contactChannel,
  effectiveDate,
  operatorName,
  permissionRows,
  serviceName,
} from '../model/policyContent';
import './PrivacyPages.css';

export function PrivacyPolicyPage() {
  return (
    <main className="privacy-page">
      <header className="privacy-hero">
        <p className="eyebrow">{serviceName}</p>
        <h1>개인정보 처리방침</h1>
        <p className="lead">
          {operatorName}은 {serviceName} 서비스 제공을 위하여 아래와 같이 개인정보를 처리합니다.
        </p>
        <dl className="summary-list" aria-label="처리방침 요약">
          <div>
            <dt>시행일</dt>
            <dd>{effectiveDate}</dd>
          </div>
          <div>
            <dt>원본 카메라 영상</dt>
            <dd>운영자 서버 저장 안 함</dd>
          </div>
          <div>
            <dt>원본 음성 파일</dt>
            <dd>운영자 서버 저장 안 함</dd>
          </div>
          <div>
            <dt>광고 목적 사용</dt>
            <dd>하지 않음</dd>
          </div>
        </dl>
      </header>

      <section className="policy-section">
        <h2>1. 개인정보의 처리 목적</h2>
        <p>
          운영자는 아동 학습 세션 생성, 게임 결과 저장, 카메라 기반 주의도 측정, 말하기 문제의 음성
          답변 인식, 서비스 품질 개선 및 문의 대응을 위해 개인정보를 처리합니다.
        </p>
      </section>

      <section className="policy-section">
        <h2>2. 처리하는 개인정보 항목</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>구분</th>
                <th>항목</th>
                <th>처리 목적</th>
                <th>보유 기간</th>
              </tr>
            </thead>
            <tbody>
              {collectionRows.map((row) => (
                <tr key={row.category}>
                  <th scope="row">{row.category}</th>
                  <td>{row.items}</td>
                  <td>{row.purpose}</td>
                  <td>{row.retention}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="note">
          운영자는 카메라로 촬영된 원본 사진 또는 동영상을 운영자 서버에 저장하지 않습니다. 주의도
          측정에는 얼굴 감지 여부, 눈/시선/고개 방향 기반 점수 등 파생 지표가 사용됩니다.
        </p>
        <p className="note">
          운영자는 마이크로 입력된 원본 음성 파일을 운영자 서버에 저장하지 않으며, 말하기 문제에서
          인식된 텍스트를 학습 결과로 저장합니다. 단말의 Android 음성 인식 서비스가 음성 입력을
          처리할 수 있으며, 해당 서비스 제공자의 정책이 적용될 수 있습니다.
        </p>
      </section>

      <section className="policy-section">
        <h2>3. 앱 접근 권한</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>권한</th>
                <th>사용 목적</th>
                <th>거부 시 영향</th>
              </tr>
            </thead>
            <tbody>
              {permissionRows.map((row) => (
                <tr key={row.permission}>
                  <th scope="row">{row.permission}</th>
                  <td>{row.reason}</td>
                  <td>{row.effect}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="policy-section">
        <h2>4. 개인정보의 보유 및 이용 기간</h2>
        <p>
          운영자는 개인정보 처리 목적이 달성되거나 이용자 또는 법정대리인이 삭제를 요청하는 경우
          지체 없이 개인정보를 파기합니다. 다만 관계 법령에 따라 보관이 필요한 경우 해당 법령에서
          정한 기간 동안 보관할 수 있습니다.
        </p>
      </section>

      <section className="policy-section">
        <h2>5. 개인정보의 제3자 제공</h2>
        <p>
          운영자는 이용자의 개인정보를 제3자에게 제공하지 않습니다. 다만 법령에 따라 요구되는
          경우에는 관련 법령에 따라 제공될 수 있습니다.
        </p>
      </section>

      <section className="policy-section">
        <h2>6. 개인정보 처리의 위탁</h2>
        <p>
          운영자는 안정적인 서비스 제공을 위해 Amazon Web Services의 클라우드 서버 인프라를 이용할
          수 있습니다. 위탁 업무는 서버 운영 환경 제공, 데이터 저장 및 서비스 운영 인프라
          제공입니다.
        </p>
      </section>

      <section className="policy-section">
        <h2>7. 만 14세 미만 아동의 개인정보 처리</h2>
        <p>
          운영자는 만 14세 미만 아동의 개인정보를 처리하는 경우 법정대리인의 동의를 받아 처리합니다.
          법정대리인은 아동의 개인정보에 대한 열람, 정정, 삭제, 처리정지를 요청할 수 있습니다.
        </p>
      </section>

      <section className="policy-section">
        <h2>8. 개인정보의 파기</h2>
        <p>
          보유 기간이 지나거나 처리 목적이 달성되어 개인정보가 불필요하게 된 경우, 운영자는 복구할
          수 없는 방법으로 해당 개인정보를 안전하게 삭제합니다.
        </p>
      </section>

      <section className="policy-section">
        <h2>9. 개인정보의 안전성 확보조치</h2>
        <p>
          운영자는 개인정보 보호를 위해 접근 권한 관리, 서버 접근 통제, 데이터베이스 접근 권한 제한,
          처리 기록 관리 등 필요한 보호조치를 수행합니다.
        </p>
      </section>

      <section className="policy-section">
        <h2>10. 정보주체와 법정대리인의 권리</h2>
        <p>
          이용자 및 법정대리인은 개인정보 열람, 정정, 삭제, 처리정지를 요청할 수 있습니다. 운영자는
          관련 법령에 따라 본인 또는 법정대리인 여부를 확인한 뒤 요청을 처리합니다.
        </p>
      </section>

      <section className="policy-section">
        <h2>11. 개인정보 보호책임자</h2>
        <address className="contact-box">
          <span>개인정보 보호책임자: {operatorName}</span>
          <span>문의: {contactChannel}</span>
        </address>
      </section>

      <section className="policy-section">
        <h2>12. 데이터 삭제 요청</h2>
        <p>
          이용자 및 법정대리인은 서비스 이용 중 서버에 저장된 개인정보 및 관련 데이터의 삭제를
          요청할 수 있습니다. 자세한 요청 방법은{' '}
          <a href="/privacy/data-delete">데이터 삭제 요청 안내</a> 페이지에서 확인할 수 있습니다.
        </p>
      </section>

      <section className="policy-section">
        <h2>13. 개인정보 처리방침의 변경</h2>
        <p>
          본 개인정보 처리방침은 {effectiveDate}부터 적용됩니다. 처리방침이 변경되는 경우 본
          페이지를 통해 변경 내용을 공개합니다.
        </p>
      </section>
    </main>
  );
}
