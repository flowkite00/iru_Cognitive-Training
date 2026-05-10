import { contactChannel, operatorName, serviceName } from '../model/policyContent';
import './PrivacyPages.css';

export function DataDeletionPage() {
  return (
    <main className="privacy-page">
      <header className="privacy-hero">
        <p className="eyebrow">{serviceName}</p>
        <h1>데이터 삭제 요청 안내</h1>
        <p className="lead">
          {operatorName}은 {serviceName} 앱 이용자 및 법정대리인의 개인정보와 관련 데이터 삭제
          요청을 아래 절차에 따라 처리합니다.
        </p>
        <dl className="summary-list" aria-label="데이터 삭제 요청 요약">
          <div>
            <dt>대상 서비스</dt>
            <dd>{serviceName}</dd>
          </div>
          <div>
            <dt>요청 가능자</dt>
            <dd>이용자 또는 법정대리인</dd>
          </div>
          <div>
            <dt>처리 기간</dt>
            <dd>요청 확인 후 30일 이내</dd>
          </div>
          <div>
            <dt>계정 생성</dt>
            <dd>1차 배포 기준 제공하지 않음</dd>
          </div>
        </dl>
      </header>

      <section className="policy-section">
        <h2>1. 삭제 요청 방법</h2>
        <p>
          데이터 삭제를 원하는 이용자 또는 법정대리인은 아래 연락처로 삭제 요청을 접수할 수
          있습니다. 요청 접수 후 운영자는 요청자의 권한을 확인하고, 관련 법령 및 내부 절차에 따라
          삭제를 진행합니다.
        </p>
        <address className="contact-box">
          <span>삭제 요청 접수: {contactChannel}</span>
          <span>개인정보 보호책임자: {operatorName}</span>
        </address>
      </section>

      <section className="policy-section">
        <h2>2. 요청 시 포함할 정보</h2>
        <ul className="policy-list">
          <li>앱 이름: {serviceName}</li>
          <li>삭제를 요청하는 데이터의 범위</li>
          <li>요청자 본인 또는 법정대리인 확인에 필요한 정보</li>
          <li>서버에 저장된 데이터를 확인하기 위해 필요한 앱 이용 식별 정보</li>
        </ul>
        <p className="note">
          운영자는 삭제 요청 처리에 필요한 최소한의 정보만 확인하며, 요청자 확인이 어려운 경우
          추가 확인 절차를 요청할 수 있습니다.
        </p>
      </section>

      <section className="policy-section">
        <h2>3. 삭제 대상 데이터</h2>
        <ul className="policy-list">
          <li>사용자가 입력한 나이 정보</li>
          <li>학습 세션 생성 및 결과 저장 과정에서 서버에 저장된 관련 데이터</li>
          <li>서비스 이용 과정에서 생성되어 서버에 저장된 기타 관련 데이터</li>
        </ul>
        <p className="note">
          {serviceName} 앱은 1차 배포 기준 앱 내 계정 생성을 제공하지 않습니다. 따라서 계정 삭제가
          아닌, 서버에 저장된 앱 이용 관련 데이터 삭제 요청으로 처리됩니다.
        </p>
      </section>

      <section className="policy-section">
        <h2>4. 보관될 수 있는 정보</h2>
        <p>
          법령 준수, 보안, 부정 이용 방지, 분쟁 대응을 위해 필요한 최소한의 정보는 관련 법령 또는
          정당한 보관 목적이 있는 기간 동안 보관될 수 있습니다. 이 경우 운영자는 보관 사유와 기간을
          요청자에게 안내합니다.
        </p>
      </section>

      <section className="policy-section">
        <h2>5. 관련 문서</h2>
        <p>
          개인정보 처리에 관한 자세한 내용은 <a href="/privacy">개인정보 처리방침</a>에서 확인할 수
          있습니다.
        </p>
      </section>
    </main>
  );
}
